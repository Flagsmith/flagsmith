"""
Reconciliation of `environments_v2` identity overrides against identity documents.

An override lives in two places — `identity_features` on the identity document,
and one document per (feature, identity) in `environments_v2` — and a write
landing between another request's read and its write is invisible to that
request's changeset, leaving the `environments_v2` document behind. The identity
document is what remote evaluation and the identity page read, so an override it
does not hold is stale, while local evaluation SDKs and the feature's identity
overrides tab still see it.
"""

from collections import defaultdict
from typing import Any, Generator

import structlog
from openfeature.evaluation_context import EvaluationContext

from environments.dynamodb import DynamoEnvironmentV2Wrapper, DynamoIdentityWrapper
from environments.models import Environment
from integrations.flagsmith.client import get_openfeature_client
from util.engine_models.identities.models import IdentityModel
from util.util import batched

logger: structlog.BoundLogger = structlog.get_logger("edge_identities")

ddb_environment_v2_wrapper = DynamoEnvironmentV2Wrapper()
ddb_identity_wrapper = DynamoIdentityWrapper()

# Overrides are keyed by feature, so an identity is looked up once per group.
ORPHANED_OVERRIDE_GROUP_SIZE = 500

RECONCILIATION_FLAG_NAME = "identity_override_reconciliation"


def identity_overrides_reconcilable() -> bool:
    """Whether both stores a reconciliation reads from are configured."""
    return ddb_environment_v2_wrapper.is_enabled and ddb_identity_wrapper.is_enabled


def is_reconciliation_enabled(environment: Environment) -> bool:
    """
    Resolve the identity override reconciliation flag, default False.

    The context carries the organisation as well as the environment, so a
    sweep can be turned on for one environment or for all of an organisation's.
    """
    organisation = environment.project.organisation
    return get_openfeature_client().get_boolean_value(
        RECONCILIATION_FLAG_NAME,
        default_value=False,
        evaluation_context=EvaluationContext(
            targeting_key=f"environment.{environment.id}",
            attributes={
                "environment.id": environment.id,
                "organisation.id": organisation.id,
                "organisation.name": organisation.name,
            },
        ),
    )


def iter_environments_to_reconcile() -> Generator[Environment, None, None]:
    """Yield the Edge environments that have reconciliation enabled."""
    environments = (
        Environment.objects.filter(project__enable_dynamo_db=True)
        .select_related("project__organisation")
        .order_by("project__organisation_id", "id")
    )
    for environment in environments.iterator():
        if is_reconciliation_enabled(environment):
            yield environment


def reconcile_identity_overrides(environment: Environment) -> None:
    """
    Delete the environment's identity overrides that its identities no longer have.

    An override rewritten between being classified and being deleted is left in
    place, so that a repair cannot lose a write the way the bug it repairs does.
    """
    log: structlog.BoundLogger = logger.bind(  # type: ignore[assignment]
        environment__id=environment.id,
    )
    log.info("identity_override.reconciliation_started")

    orphaned_count = deleted_count = skipped_count = 0

    for document_key, featurestate_uuid in _iter_orphaned_overrides(environment):
        orphaned_count += 1
        if ddb_environment_v2_wrapper.delete_identity_override_if_unchanged(
            environment_id=environment.id,
            document_key=document_key,
            featurestate_uuid=featurestate_uuid,
        ):
            deleted_count += 1
        else:
            skipped_count += 1
            log.info(
                "identity_override.delete_skipped",
                document_key=document_key,
            )

    log.info(
        "identity_override.reconciliation_finished",
        orphaned__count=orphaned_count,
        deleted__count=deleted_count,
        skipped__count=skipped_count,
    )


def _iter_orphaned_overrides(
    environment: Environment,
) -> Generator[tuple[str, str], None, None]:
    override_documents = (
        ddb_environment_v2_wrapper.iter_identity_overrides_by_environment_id(
            environment_id=environment.id,
            projection_expression_attributes=[
                "document_key",
                "identifier",
                "identity_uuid",
                "feature_state.feature.id",
                "feature_state.featurestate_uuid",
            ],
        )
    )
    # An environment's overrides are unbounded, so they are read in groups.
    for override_document_group in batched(
        override_documents,
        size=ORPHANED_OVERRIDE_GROUP_SIZE,
    ):
        documents_by_identifier: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for override_document in override_document_group:
            documents_by_identifier[override_document["identifier"]].append(
                override_document
            )
        identifiers_by_composite_key = {
            IdentityModel.generate_composite_key(
                environment.api_key, identifier
            ): identifier
            for identifier in documents_by_identifier
        }
        identity_documents = {
            identity_document["composite_key"]: identity_document
            for identity_document in ddb_identity_wrapper.iter_items_by_composite_keys(
                identifiers_by_composite_key,
                projection_expression="composite_key,identity_uuid,identity_features",
                # A lagging read would classify a live identity as deleted.
                consistent_read=True,
            )
        }
        for composite_key, identifier in identifiers_by_composite_key.items():
            # An absent identity leaves no uuid to match and no features to hold.
            identity_document = identity_documents.get(composite_key) or {}
            overridden_feature_ids = {
                int(feature_state["feature"]["id"])
                for feature_state in identity_document.get("identity_features") or []
            }
            for override_document in documents_by_identifier[identifier]:
                if _is_orphaned(
                    override_document,
                    identity_uuid=identity_document.get("identity_uuid"),
                    overridden_feature_ids=overridden_feature_ids,
                ):
                    yield (
                        override_document["document_key"],
                        override_document["feature_state"]["featurestate_uuid"],
                    )


def _is_orphaned(
    override_document: dict[str, Any],
    *,
    identity_uuid: str | None,
    overridden_feature_ids: set[int],
) -> bool:
    if identity_uuid is None:
        return True
    if identity_uuid != override_document["identity_uuid"]:
        return True
    return (
        int(override_document["feature_state"]["feature"]["id"])
        not in overridden_feature_ids
    )
