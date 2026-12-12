import json
from collections import defaultdict
from collections.abc import Collection

import structlog
from django.db import transaction
from django.db.models import QuerySet
from django.utils import timezone
from flag_engine.segments import constants
from rest_framework.exceptions import APIException

from api_keys.user import APIKeyUser
from audit.constants import (
    FEATURE_DEPENDENCY_CREATED_MESSAGE,
    FEATURE_DEPENDENCY_DELETED_MESSAGE,
)
from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from core.dataclasses import AuthorData
from environments.models import Environment
from features.dependencies.exceptions import (
    ChangeRequestRequiredError,
    CircularDependencyError,
    DependencyExistsError,
    DependencyNotFoundError,
    FeatureHasDependentsError,
    FeatureIsPrerequisiteError,
    FeatureIsReferencedError,
    PrerequisiteFeatureNotFoundError,
    PrerequisiteHasPrerequisiteError,
    PrerequisiteIsSelfError,
)
from features.dependencies.mappers import (
    map_reference_to_dependency_edge,
    map_reference_to_referencing_segment,
    map_rules_to_prerequisite_feature_names,
)
from features.dependencies.models import SegmentFlagReference
from features.dependencies.types import (
    DependencyChangeAction,
    DependencyChangeOperation,
    DependencyEdge,
    DependencyImpactAnalysis,
    DependencyImpactPath,
    DependencyList,
    DependencyPath,
    EffectiveDependencyStatus,
    EnvironmentDependencyGraph,
    EnvironmentDependencySummary,
    FeatureEnvironmentDependencyState,
    FeatureName,
    ReferencingEnvironment,
    ReferencingSegment,
)
from features.models import Feature, FeatureSegment
from features.versioning.models import VersionChangeSet
from features.versioning.versioning_service import get_environment_flags_list
from features.workflows.core.models import ChangeRequest
from projects.code_references.models import ScannedCodeReferences
from projects.models import Project
from segments.models import Segment, SegmentManagedBy
from segments.services import get_live_overrides, write_segment_rules
from segments.types import SegmentCondition, SegmentRule
from users.models import FFAdminUser

logger = structlog.get_logger("features")

FLAG_DEPENDENCIES_ADVISORY_LOCK_NAMESPACE = int.from_bytes(b"FLDP")


def index_segment_flag_references(segment: "Segment") -> None:
    """Materialise the segment's `$.flags` conditions as SegmentFlagReference rows."""
    feature_names_by_json_path = map_rules_to_prerequisite_feature_names(
        segment.rules_data or []
    )
    feature_ids_by_name = dict(
        Feature.objects.filter(
            project_id=segment.project_id,
            name__in=set(feature_names_by_json_path.values()),
        ).values_list("name", "id")
    )
    for condition_json_path, feature_name in feature_names_by_json_path.items():
        if feature_name not in feature_ids_by_name:
            raise PrerequisiteFeatureNotFoundError(
                prerequisite_feature=feature_name,
                condition_json_path=condition_json_path,
            )
    references = SegmentFlagReference.objects.filter(segment=segment)
    previous_feature_names = set(
        references.values_list("prerequisite_feature__name", flat=True)
    )
    references.delete()
    SegmentFlagReference.objects.bulk_create(
        SegmentFlagReference(
            segment=segment,
            prerequisite_feature_id=feature_ids_by_name[feature_name],
            condition_json_path=condition_json_path,
        )
        for condition_json_path, feature_name in feature_names_by_json_path.items()
    )
    for override in FeatureSegment.objects.filter(segment=segment).select_related(
        "environment__project", "feature"
    ):
        report_flag_dependencies(
            environment=override.environment,
            feature=override.feature,
            created=feature_ids_by_name.keys() - previous_feature_names,
            deleted=previous_feature_names - feature_ids_by_name.keys(),
        )


def delete_segment_flag_references(segment: "Segment") -> None:
    """Drop the segment's index rows, reporting every dependency lost."""
    references = SegmentFlagReference.objects.filter(segment=segment).select_related(
        "prerequisite_feature"
    )
    overrides = FeatureSegment.objects.filter(segment=segment).select_related(
        "environment", "feature"
    )
    for override in overrides:
        for reference in references:
            logger.info(
                "dependencies.deleted",
                organisation__id=segment.project.organisation_id,
                project__id=segment.project_id,
                environment__key=override.environment.api_key,
                feature__name=override.feature.name,
                prerequisite_feature__name=reference.prerequisite_feature.name,
            )
    references.delete()


def report_flag_dependencies(
    *,
    environment: Environment,
    feature: Feature,
    created: Collection[FeatureName],
    deleted: Collection[FeatureName],
) -> None:
    """Report the prerequisites a feature gains and loses in an environment."""
    log = logger.bind(
        organisation__id=environment.project.organisation_id,
        project__id=environment.project_id,
        environment__key=environment.api_key,
        feature__name=feature.name,
    )
    for feature_name in deleted:
        log.info("dependencies.deleted", prerequisite_feature__name=feature_name)
    for feature_name in created:
        log.info("dependencies.created", prerequisite_feature__name=feature_name)


def report_flag_dependency_changes(
    *,
    environment: Environment,
    feature: Feature,
    created_segment_ids: Collection[int],
    deleted_segment_ids: Collection[int],
    author: AuthorData,
) -> None:
    """Report and audit the prerequisites a feature gains and loses as its
    segment overrides go live."""
    created: set[FeatureName] = set()
    deleted: set[FeatureName] = set()
    for reference in SegmentFlagReference.objects.filter(
        segment_id__in=[*created_segment_ids, *deleted_segment_ids]
    ).select_related("segment", "prerequisite_feature"):
        is_created = reference.segment_id in created_segment_ids
        (created if is_created else deleted).add(reference.prerequisite_feature.name)
        if reference.segment.managed_by == SegmentManagedBy.DEPENDENCY:
            message = (
                FEATURE_DEPENDENCY_CREATED_MESSAGE
                if is_created
                else FEATURE_DEPENDENCY_DELETED_MESSAGE
            )
            AuditLog.objects.create(
                environment=environment,
                project=environment.project,
                related_object_type=RelatedObjectType.FEATURE.name,
                related_object_id=feature.id,
                author=author.user,
                master_api_key=author.api_key,
                log=message % (reference.prerequisite_feature.name, feature.name),
            )
    report_flag_dependencies(
        environment=environment, feature=feature, created=created, deleted=deleted
    )


def validate_segment_flag_dependencies(segment: "Segment") -> None:
    """Raise if any feature the segment overrides ends up depending on itself.

    Must run inside the transaction writing the dependency change, so the
    project lock taken here is held until that change commits.
    """
    _lock_project_flag_dependencies(segment.project_id)
    existing_references = SegmentFlagReference.objects.filter(segment=segment)
    if not existing_references.exists():
        return
    edges_by_environment_id: dict[int, dict[FeatureName, list[DependencyEdge]]] = {}
    for override in (
        get_live_overrides(include_scheduled=True)
        .filter(segment=segment)
        .select_related("environment", "feature")
    ):
        if override.environment_id not in edges_by_environment_id:
            edges_by_environment_id[override.environment_id] = _get_dependency_edges(
                get_live_overrides(include_scheduled=True).filter(
                    environment=override.environment
                )
            )
        edges = edges_by_environment_id[override.environment_id]
        pending: list[DependencyPath] = [
            [edge] for edge in edges[override.feature.name]
        ]
        visited: set[str] = set()
        while pending:
            path = pending.pop()
            if (
                prerequisite_feature_name := path[-1]["prerequisite"]["name"]
            ) in visited:
                continue
            if prerequisite_feature_name == override.feature.name:
                logger.info(
                    "dependencies.create_failed",
                    organisation__id=segment.project.organisation_id,
                    project__id=segment.project_id,
                    environment__key=override.environment.api_key,
                    feature__name=override.feature.name,
                    prerequisite_feature__name=path[0]["prerequisite"]["name"],
                )
                raise CircularDependencyError(
                    environment={
                        "key": override.environment.api_key,
                        "name": override.environment.name,
                    },
                    path=path,
                )
            visited.add(prerequisite_feature_name)
            pending += [[*path, edge] for edge in edges[prerequisite_feature_name]]


def validate_feature_is_not_prerequisite(feature: Feature) -> None:
    """Raise if the feature is a prerequisite, or a user segment references it.

    System segments outlive their dependencies, for reuse and version history,
    so only their live or scheduled overrides make the feature a prerequisite.
    """
    _lock_project_flag_dependencies(feature.project_id)
    references = list(
        SegmentFlagReference.objects.filter(
            prerequisite_feature=feature
        ).select_related("segment")
    )
    if not references:
        return
    dependent_override = (
        get_live_overrides(include_scheduled=True)
        .filter(segment__flag_references__prerequisite_feature=feature)
        .select_related("environment")
        .order_by("environment_id")
        .first()
    )
    if dependent_override is None:
        if user_segment_references := [
            reference
            for reference in references
            if not reference.segment.is_system_segment
        ]:
            raise FeatureIsReferencedError(
                feature_name=feature.name,
                segments=[
                    map_reference_to_referencing_segment(reference)
                    for reference in user_segment_references
                ],
            )
        return
    environment = dependent_override.environment
    edges = _get_dependency_edges(
        get_live_overrides(include_scheduled=True).filter(environment=environment)
    )
    raise FeatureHasDependentsError(
        environment={"key": environment.api_key, "name": environment.name},
        path=[
            edge
            for feature_edges in edges.values()
            for edge in feature_edges
            if edge["prerequisite"]["id"] == feature.id
        ],
    )


def _lock_project_flag_dependencies(project_id: int) -> None:
    connection = transaction.get_connection()
    if not connection.in_atomic_block:
        raise RuntimeError("Flag dependencies must be locked inside a transaction.")
    if connection.vendor != "postgresql":
        # Oracle and MySQL (Enterprise Edition) lack advisory locks, so lock
        # the project row instead. PostgreSQL avoids this as it would also
        # block inserts of rows referencing the project.
        list(Project.objects.select_for_update().filter(pk=project_id).values("pk"))
        return
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT pg_advisory_xact_lock(%s, %s)",
            [FLAG_DEPENDENCIES_ADVISORY_LOCK_NAMESPACE, project_id],
        )


def _get_dependency_edges(
    overrides: "QuerySet[FeatureSegment]",
) -> dict[FeatureName, list[DependencyEdge]]:
    edges: dict[FeatureName, list[DependencyEdge]] = defaultdict(list)
    for (
        feature_id,
        feature_name,
        prerequisite_feature_id,
        prerequisite_feature_name,
        segment_id,
        segment_name,
        segment_rules,
        condition_json_path,
        is_system_segment,
    ) in (
        overrides.filter(segment__flag_references__isnull=False)
        .order_by("id")
        .values_list(
            "feature__id",
            "feature__name",
            "segment__flag_references__prerequisite_feature__id",
            "segment__flag_references__prerequisite_feature__name",
            "segment__id",
            "segment__name",
            "segment__rules_data",
            "segment__flag_references__condition_json_path",
            "segment__is_system_segment",
        )
    ):
        assert segment_rules is not None
        edges[feature_name].append(
            {
                "feature": {"id": feature_id, "name": feature_name},
                "prerequisite": {
                    "id": prerequisite_feature_id,
                    "name": prerequisite_feature_name,
                },
                "segment": {
                    "id": segment_id,
                    "name": segment_name,
                    "rules": segment_rules,
                    "condition_json_path": condition_json_path,
                    "is_system": is_system_segment,
                },
            }
        )
    return edges


def _get_scheduled_change_sets(
    environment: Environment,
) -> "QuerySet[VersionChangeSet]":
    change_sets: "QuerySet[VersionChangeSet]" = VersionChangeSet.objects.filter(
        environment=environment,
        change_request__committed_at__isnull=False,
        published_at__isnull=True,
        live_from__gt=timezone.now(),
    )
    return change_sets


def _get_dependency_edges_to_validate(
    environment: Environment,
    change_request: ChangeRequest | None,
) -> dict[FeatureName, list[DependencyEdge]]:
    edges = _get_dependency_edges(
        get_live_overrides(include_scheduled=True).filter(environment=environment)
    )
    _apply_change_sets(  # Scheduled deletions leave edges live until they publish.
        edges, _get_scheduled_change_sets(environment), include_deletions=False
    )
    if change_request is not None:
        _apply_change_sets(edges, change_request.change_sets.all())
    return edges


def _get_live_dependency_edges(
    environment: Environment,
    change_request: ChangeRequest | None,
) -> dict[FeatureName, list[DependencyEdge]]:
    edges = _get_dependency_edges(get_live_overrides().filter(environment=environment))
    if change_request is not None:
        _apply_change_sets(edges, change_request.change_sets.all())
    return edges


def _apply_change_sets(
    edges: dict[FeatureName, list[DependencyEdge]],
    change_sets: "QuerySet[VersionChangeSet]",
    *,
    include_deletions: bool = True,
) -> None:
    for change_set in change_sets.select_related("feature").order_by("live_from", "id"):
        feature = change_set.feature
        deleted_segment_ids = (
            set(change_set.get_parsed_segment_ids_to_delete_overrides())
            if include_deletions
            else set()
        )
        feature_edges = [
            edge
            for edge in edges[feature.name]
            if edge["segment"]["id"] not in deleted_segment_ids
        ]
        created_references = (
            SegmentFlagReference.objects.filter(
                segment_id__in=change_set.get_parsed_segment_ids_to_create_overrides()
            )
            .exclude(segment_id__in=[edge["segment"]["id"] for edge in feature_edges])
            .select_related("segment", "prerequisite_feature")
            .order_by("id")
        )
        edges[feature.name] = [
            *feature_edges,
            *(
                map_reference_to_dependency_edge(feature=feature, reference=reference)
                for reference in created_references
            ),
        ]


def list_flag_dependencies(
    *,
    environment: Environment,
    feature: Feature,
    change_request: ChangeRequest | None = None,
) -> DependencyList:
    """List the features the feature depends on in the environment.

    Given an uncommitted change request, list them as if it were live.
    """
    edges = _get_live_dependency_edges(environment, change_request)
    return {"results": edges[feature.name]}


def list_flag_dependents(
    *,
    environment: Environment,
    feature: Feature,
    change_request: ChangeRequest | None = None,
) -> DependencyList:
    """List the features depending on the feature in the environment.

    Given an uncommitted change request, list them as if it were live.
    """
    edges = _get_live_dependency_edges(environment, change_request)
    return {
        "results": [
            edge
            for feature_edges in edges.values()
            for edge in feature_edges
            if edge["prerequisite"]["id"] == feature.id
        ]
    }


def _build_reverse_dependency_index(
    edges: dict[FeatureName, list[DependencyEdge]],
) -> dict[int, list[DependencyEdge]]:
    reverse_index: dict[int, list[DependencyEdge]] = defaultdict(list)
    for feature_edges in edges.values():
        for edge in feature_edges:
            reverse_index[edge["prerequisite"]["id"]].append(edge)
    return reverse_index


def _collect_transitive_dependent_paths(
    *,
    feature_id: int,
    reverse_index: dict[int, list[DependencyEdge]],
) -> list[DependencyImpactPath]:
    """Walk reverse prerequisite links and return dependent paths with evidence."""
    from collections import deque

    results: list[DependencyImpactPath] = []
    seen_dependent_ids: set[int] = set()
    queue: deque[tuple[int, DependencyPath]] = deque()

    for edge in reverse_index.get(feature_id, []):
        dependent_id = edge["feature"]["id"]
        path: DependencyPath = [edge]
        if dependent_id not in seen_dependent_ids:
            seen_dependent_ids.add(dependent_id)
            results.append({"dependent": edge["feature"], "path": path})
        queue.append((dependent_id, path))

    while queue:
        prerequisite_feature_id, path_to_prerequisite = queue.popleft()
        for edge in reverse_index.get(prerequisite_feature_id, []):
            dependent_id = edge["feature"]["id"]
            extended: DependencyPath = [edge, *path_to_prerequisite]
            if dependent_id == feature_id:
                continue
            feature_ids_on_suffix = {e["feature"]["id"] for e in path_to_prerequisite}
            if dependent_id in feature_ids_on_suffix:
                continue
            if dependent_id not in seen_dependent_ids:
                seen_dependent_ids.add(dependent_id)
                results.append({"dependent": edge["feature"], "path": extended})
            queue.append((dependent_id, extended))

    return results


def list_referencing_segments_for_feature_in_environment(
    *,
    feature: Feature,
    environment: Environment,
) -> list[ReferencingSegment]:
    """Segments in the environment whose rules reference the feature flag."""
    reference_qs = (
        SegmentFlagReference.objects.filter(
            prerequisite_feature=feature,
            segment__feature_segments__environment=environment,
        )
        .select_related("segment", "prerequisite_feature")
        .order_by("segment_id", "id")
    )
    seen_segment_ids: set[int] = set()
    references = []
    for reference in reference_qs:
        if reference.segment_id in seen_segment_ids:
            continue
        seen_segment_ids.add(reference.segment_id)
        references.append(reference)
    return [map_reference_to_referencing_segment(reference) for reference in references]


def _environment_configured_enabled_map(
    environment: Environment,
) -> dict[FeatureName, bool]:
    """Environment-default enabled values (no identity or segment overrides).

    Prerequisite edges are stored as system segment overrides whose FeatureState
    is typically disabled. Those must not replace the environment-level toggle
    shown on the Features page.
    """
    enabled: dict[FeatureName, bool] = {}
    for state in get_environment_flags_list(environment):
        if state.identity_id is not None:
            continue
        if state.feature_segment_id is not None:
            continue
        if state.feature_id and state.feature:
            enabled[state.feature.name] = bool(state.enabled)
    return enabled


def _effective_dependency_status(
    *,
    feature_id: int,
    feature_name: FeatureName,
    configured_enabled: bool,
    prerequisite_names: list[FeatureName],
    enabled_map: dict[FeatureName, bool],
) -> EffectiveDependencyStatus:
    if feature_name not in enabled_map:
        return "unknown"
    if not configured_enabled:
        return "disabled"
    if not prerequisite_names:
        return "enabled"
    for prerequisite_name in prerequisite_names:
        if not enabled_map.get(prerequisite_name, False):
            return "blocked"
    return "enabled"


def _build_environment_dependency_insights(
    *,
    environment: Environment,
    flat_edges: list[DependencyEdge],
) -> tuple[
    EnvironmentDependencySummary,
    list[FeatureEnvironmentDependencyState],
    list[str],
]:
    enabled_map = _environment_configured_enabled_map(environment)
    limitations = [
        "structural_impact_only",
        "no_live_configuration_changed",
        "identity_overrides_not_evaluated",
    ]

    prereq_names_by_dependent: dict[int, list[FeatureName]] = defaultdict(list)
    dependents_by_prereq: dict[int, set[int]] = defaultdict(set)
    connected_ids: set[int] = set()
    prerequisite_ids: set[int] = set()

    for edge in flat_edges:
        dependent_id = edge["feature"]["id"]
        prereq_id = edge["prerequisite"]["id"]
        connected_ids.add(dependent_id)
        connected_ids.add(prereq_id)
        prerequisite_ids.add(prereq_id)
        prereq_names_by_dependent[dependent_id].append(edge["prerequisite"]["name"])
        dependents_by_prereq[prereq_id].add(dependent_id)

    id_by_name = {
        f.id: f.name
        for f in Feature.objects.filter(project_id=environment.project_id).only(
            "id", "name"
        )
    }
    name_by_id = {fid: name for fid, name in id_by_name.items()}

    feature_states: list[FeatureEnvironmentDependencyState] = []
    blocked_count = 0
    for feature_id, feature_name in id_by_name.items():
        if feature_name not in enabled_map:
            configured_enabled: bool | None = None
            status: EffectiveDependencyStatus = "unknown"
        else:
            configured_enabled = enabled_map[feature_name]
            prereq_names = prereq_names_by_dependent.get(feature_id, [])
            status = _effective_dependency_status(
                feature_id=feature_id,
                feature_name=feature_name,
                configured_enabled=configured_enabled,
                prerequisite_names=prereq_names,
                enabled_map=enabled_map,
            )
        prereq_names = prereq_names_by_dependent.get(feature_id, [])
        if status == "blocked":
            blocked_count += 1
        feature_states.append(
            {
                "id": feature_id,
                "name": feature_name,
                "configured_enabled": configured_enabled,
                "effective_status": status,
                "prerequisite_count": len(prereq_names),
                "dependent_count": len(dependents_by_prereq.get(feature_id, set())),
            }
        )

    hub_feature_id: int | None = None
    hub_feature_name: FeatureName | None = None
    hub_dependent_count = 0
    for prereq_id, dependent_ids in dependents_by_prereq.items():
        count = len(dependent_ids)
        if count > hub_dependent_count:
            hub_dependent_count = count
            hub_feature_id = prereq_id
            hub_feature_name = name_by_id.get(prereq_id)

    summary: EnvironmentDependencySummary = {
        "total_features": len(enabled_map),
        "connected_features": len(connected_ids),
        "relationship_count": len(flat_edges),
        "blocked_features": blocked_count,
        "prerequisite_features": len(prerequisite_ids),
        "hub_feature_id": hub_feature_id,
        "hub_feature_name": hub_feature_name,
        "hub_dependent_count": hub_dependent_count,
    }
    return summary, feature_states, limitations


def list_environment_dependency_graph(
    *,
    environment: Environment,
    change_request: ChangeRequest | None = None,
) -> EnvironmentDependencyGraph:
    """List every live prerequisite edge in the environment."""
    edges = _get_live_dependency_edges(environment, change_request)
    flat_edges = [edge for feature_edges in edges.values() for edge in feature_edges]
    summary, feature_states, limitations = _build_environment_dependency_insights(
        environment=environment,
        flat_edges=flat_edges,
    )
    if change_request is not None:
        limitations.append("change_request_edges_only")
    return {
        "edges": flat_edges,
        "limitations": limitations,
        "environment": {
            "key": environment.api_key,
            "name": environment.name,
        },
        "summary": summary,
        "features": feature_states,
    }


def _count_code_references(feature: Feature) -> int:
    return ScannedCodeReferences.objects.filter(feature=feature).count()


def analyze_flag_dependency_impact(
    *,
    environment: Environment,
    feature: Feature,
    change_request: ChangeRequest | None = None,
) -> DependencyImpactAnalysis:
    """Return a read-only structural view of downstream flag dependencies."""
    edges = _get_live_dependency_edges(environment, change_request)
    direct_dependencies = list(edges.get(feature.name, []))
    direct_dependents = list_flag_dependents(
        environment=environment, feature=feature, change_request=change_request
    )["results"]
    reverse_index = _build_reverse_dependency_index(edges)
    transitive_dependents = _collect_transitive_dependent_paths(
        feature_id=feature.id,
        reverse_index=reverse_index,
    )
    if change_request:
        seen_segment_ids: set[int] = set()
        referencing_segments = []
        for edge in direct_dependencies:
            segment_id = edge["segment"]["id"]
            if segment_id in seen_segment_ids:
                continue
            seen_segment_ids.add(segment_id)
            referencing_segments.append(edge["segment"])
    else:
        referencing_segments = list_referencing_segments_for_feature_in_environment(
            feature=feature,
            environment=environment,
        )
    return {
        "feature": {"id": feature.id, "name": feature.name},
        "direct_dependencies": direct_dependencies,
        "direct_dependents": direct_dependents,
        "transitive_dependents": transitive_dependents,
        "referencing_segments": referencing_segments,
        "code_reference_count": _count_code_references(feature),
        "limitations": [
            "structural_impact_only",
            "no_live_configuration_changed",
            "identity_overrides_not_evaluated",
            "code_references_are_usage_evidence_not_dependencies",
        ],
    }


def get_prerequisite_feature_names_by_environment(
    feature: Feature,
) -> dict[Environment, set[FeatureName]]:
    """Return the features the feature depends on, live or scheduled, per environment."""
    names_by_environment_id: dict[int, set[FeatureName]] = defaultdict(set)
    for environment_id, prerequisite_feature_name in (
        get_live_overrides(include_scheduled=True)
        .filter(feature=feature, segment__flag_references__isnull=False)
        .values_list(
            "environment_id", "segment__flag_references__prerequisite_feature__name"
        )
    ):
        names_by_environment_id[environment_id].add(prerequisite_feature_name)
    return {
        environment: names_by_environment_id[environment.id]
        for environment in Environment.objects.filter(
            id__in=names_by_environment_id.keys()
        ).select_related("project")
    }


def _check_dependency_is_allowed(
    *,
    environment: Environment,
    edges: dict[FeatureName, list[DependencyEdge]],
    feature: Feature,
    prerequisite_feature: Feature,
) -> None:
    log = logger.bind(
        organisation__id=environment.project.organisation_id,
        project__id=environment.project_id,
        environment__key=environment.api_key,
        feature__name=feature.name,
        prerequisite_feature__name=prerequisite_feature.name,
    )
    referencing_environment: ReferencingEnvironment = {
        "key": environment.api_key,
        "name": environment.name,
    }
    if existing_edges := [
        edge
        for edge in edges[feature.name]
        if edge["prerequisite"]["id"] == prerequisite_feature.id
    ]:
        log.info("dependencies.create_failed")
        raise DependencyExistsError(
            environment=referencing_environment, path=existing_edges
        )
    if prerequisite_edges := edges[prerequisite_feature.name]:
        log.info("dependencies.create_failed")
        raise PrerequisiteHasPrerequisiteError(
            environment=referencing_environment, path=prerequisite_edges
        )
    if dependent_edges := [
        edge
        for feature_edges in edges.values()
        for edge in feature_edges
        if edge["prerequisite"]["id"] == feature.id
    ]:
        log.info("dependencies.create_failed")
        raise FeatureIsPrerequisiteError(
            environment=referencing_environment, path=dependent_edges
        )


def validate_change_request_flag_dependencies(change_request: ChangeRequest) -> None:
    """Raise if any dependency the change request stages is no longer allowed.

    Must run before committing the change request, as other changes may have
    gone live or been scheduled since the dependency was staged.
    """
    if (environment := change_request.environment) is None:
        return
    with transaction.atomic():
        _lock_project_flag_dependencies(environment.project_id)
        edges = _get_dependency_edges_to_validate(environment, change_request)
        for change_set in change_request.change_sets.select_related("feature"):
            feature = change_set.feature
            for reference in SegmentFlagReference.objects.filter(
                segment_id__in=change_set.get_parsed_segment_ids_to_create_overrides(),
                segment__managed_by=SegmentManagedBy.DEPENDENCY,
            ).select_related("prerequisite_feature"):
                edges_without_staged = edges.copy()
                edges_without_staged[feature.name] = [
                    edge
                    for edge in edges[feature.name]
                    if edge["segment"]["id"] != reference.segment_id
                ]
                _check_dependency_is_allowed(
                    environment=environment,
                    edges=edges_without_staged,
                    feature=feature,
                    prerequisite_feature=reference.prerequisite_feature,
                )


def create_flag_dependency(
    *,
    environment: Environment,
    feature: Feature,
    prerequisite_feature: Feature,
    author: FFAdminUser | APIKeyUser,
    change_request: ChangeRequest | None = None,
) -> DependencyEdge:
    """Disable the feature in the environment unless the prerequisite is enabled."""
    from features.feature_segments.services import get_next_segment_override_priority
    from features.future.services import update_flag

    log = logger.bind(
        organisation__id=environment.project.organisation_id,
        project__id=environment.project_id,
        environment__key=environment.api_key,
        feature__name=feature.name,
        prerequisite_feature__name=prerequisite_feature.name,
    )
    if change_request is None and environment.is_workflow_enabled:
        log.info("dependencies.create_failed")
        raise ChangeRequestRequiredError()
    if feature.id == prerequisite_feature.id:
        log.info("dependencies.create_failed")
        raise PrerequisiteIsSelfError()
    with transaction.atomic():
        _lock_project_flag_dependencies(environment.project_id)
        _check_dependency_is_allowed(
            environment=environment,
            edges=_get_dependency_edges_to_validate(environment, change_request),
            feature=feature,
            prerequisite_feature=prerequisite_feature,
        )
        segment = _get_or_create_dependency_segment(
            feature=feature, prerequisite_feature=prerequisite_feature
        )
        overrides = get_live_overrides(include_scheduled=True).filter(
            environment=environment, feature=feature
        )
        update_flag(
            environment=environment,
            feature=feature,
            changes={
                "segment_overrides": [
                    {
                        "segment": {"id": segment.id},
                        "enabled": False,
                        "priority": 0
                        if change_request
                        else get_next_segment_override_priority(
                            environment=environment, feature=feature
                        ),
                    }
                ]
            },
            replace=False,
            author=AuthorData.from_user(author),
            change_request=change_request,
            overwrite_system_segment_overrides=True,
        )
        if change_request is None:
            overrides.get(segment=segment).to(0)
    return map_reference_to_dependency_edge(
        feature=feature,
        reference=SegmentFlagReference.objects.select_related(
            "segment", "prerequisite_feature"
        ).get(segment=segment, prerequisite_feature=prerequisite_feature),
    )


def delete_flag_dependency(
    *,
    environment: Environment,
    feature: Feature,
    prerequisite_feature: Feature,
    author: FFAdminUser | APIKeyUser,
    change_request: ChangeRequest | None = None,
) -> None:
    """Stop the feature depending on the prerequisite in the environment.

    Only removes the feature's override for the dependency's system segment,
    leaving the segment, shared across environments, as is.
    """
    from features.future.services import (  # It imports this module.
        delete_segment_override,
    )

    log = logger.bind(
        organisation__id=environment.project.organisation_id,
        project__id=environment.project_id,
        environment__key=environment.api_key,
        feature__name=feature.name,
        prerequisite_feature__name=prerequisite_feature.name,
    )
    if change_request is None and environment.is_workflow_enabled:
        log.info("dependencies.delete_failed")
        raise ChangeRequestRequiredError()
    with transaction.atomic():
        _lock_project_flag_dependencies(environment.project_id)
        all_edges = _get_live_dependency_edges(environment, change_request)
        feature_edges = all_edges[feature.name]
        if not (
            edges := [
                edge
                for edge in feature_edges
                if edge["prerequisite"]["id"] == prerequisite_feature.id
                and edge["segment"]["is_system"]
            ]
        ):
            log.info("dependencies.delete_failed")
            raise DependencyNotFoundError(
                feature_name=feature.name,
                prerequisite_feature_name=prerequisite_feature.name,
            )
        [edge] = edges
        delete_segment_override(
            environment=environment,
            feature=feature,
            segment_id=edge["segment"]["id"],
            author=AuthorData.from_user(author),
            change_request=change_request,
            overwrite_system_segment_overrides=True,
        )


def apply_flag_dependency_changes(
    *,
    environment: Environment,
    removals: list[tuple[Feature, Feature]],
    additions: list[tuple[Feature, Feature]],
    author: FFAdminUser | APIKeyUser,
    change_request: ChangeRequest | None = None,
) -> EnvironmentDependencyGraph:
    """Apply several dependency changes in the environment, all or none.

    Each `(feature, prerequisite_feature)` pair goes through the same service
    as a single change, so validation, versioning, change requests and audit
    logs behave identically. Removals run first, so a batch can free a feature
    from its prerequisites before making it a prerequisite itself. Each change
    is validated against the ones before it, and the first refusal rolls the
    whole batch back, naming the change that caused it.
    """
    log = logger.bind(
        organisation__id=environment.project.organisation_id,
        project__id=environment.project_id,
        environment__key=environment.api_key,
    )
    operations: list[tuple[DependencyChangeAction, Feature, Feature]] = [
        *(("remove", feature, prerequisite) for feature, prerequisite in removals),
        *(("add", feature, prerequisite) for feature, prerequisite in additions),
    ]
    with transaction.atomic():
        for index, (action, feature, prerequisite_feature) in enumerate(operations):
            try:
                if action == "remove":
                    delete_flag_dependency(
                        environment=environment,
                        feature=feature,
                        prerequisite_feature=prerequisite_feature,
                        author=author,
                        change_request=change_request,
                    )
                else:
                    create_flag_dependency(
                        environment=environment,
                        feature=feature,
                        prerequisite_feature=prerequisite_feature,
                        author=author,
                        change_request=change_request,
                    )
            except APIException as exception:
                log.info(
                    "dependencies.batch_apply_failed",
                    operations__count=len(operations),
                    failed_operation__index=index,
                )
                if isinstance(exception.detail, dict):
                    operation: DependencyChangeOperation = {
                        "index": index,
                        "action": action,
                        "feature_id": feature.id,
                        "prerequisite_feature_id": prerequisite_feature.id,
                    }
                    # DRF types error detail values as strings only.
                    exception.detail["operation"] = operation  # type: ignore[assignment]
                raise
    log.info(
        "dependencies.batch_applied",
        additions__count=len(additions),
        removals__count=len(removals),
        change_request__id=change_request.id if change_request else None,
    )
    return list_environment_dependency_graph(
        environment=environment, change_request=change_request
    )


def _get_or_create_dependency_segment(
    *,
    feature: Feature,
    prerequisite_feature: Feature,
) -> Segment:
    """Get the system segment matching when the prerequisite isn't enabled.

    The segment is shared by every environment the dependency exists in, and
    its rules never change once created. This makes dependency changes pure
    segment override changes, versioned along with the feature.
    """
    condition: SegmentCondition = {
        "property": f"$.flags[{json.dumps(prerequisite_feature.name)}].enabled",
        "operator": constants.NOT_EQUAL,
        "value": "true",
        "description": None,
    }
    rules: list[SegmentRule] = [
        {"type": constants.ANY_RULE, "conditions": [condition], "rules": []}
    ]
    segment: Segment
    created: bool
    segment, created = Segment.objects.get_or_create(
        project_id=feature.project_id,
        is_system_segment=True,
        feature=feature,
        name=f"{feature.name}-depends-on-{prerequisite_feature.name}",
        defaults={"managed_by": SegmentManagedBy.DEPENDENCY, "rules_data": rules},
    )
    if created:
        write_segment_rules(segment, rules)
        index_segment_flag_references(segment)
    return segment
