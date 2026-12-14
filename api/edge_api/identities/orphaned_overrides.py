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

import typing
from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import Any, Generator

import structlog

from edge_api.identities.dataclasses import (
    OrphanedIdentityOverride,
    OrphanedIdentityOverrideReason,
)
from environments.dynamodb import DynamoEnvironmentV2Wrapper, DynamoIdentityWrapper
from environments.models import Environment
from integrations.flagsmith.client import get_openfeature_client
from util.engine_models.identities.models import IdentityModel
from util.util import batched

if typing.TYPE_CHECKING:
    from organisations.models import Organisation

logger: structlog.BoundLogger = structlog.get_logger("edge_identities")

ddb_environment_v2_wrapper = DynamoEnvironmentV2Wrapper()
ddb_identity_wrapper = DynamoIdentityWrapper()

# Overrides are keyed by feature, so an identity is looked up once per group.
ORPHANED_OVERRIDE_GROUP_SIZE = 500

RECONCILIATION_FLAG_NAME = "identity_override_reconciliation"


@dataclass(frozen=True)
class ReconciliationSummary:
    orphaned_count: int
    deleted_count: int
    skipped_count: int
    reasons: dict[str, int]


def identity_overrides_reconcilable() -> bool:
    """Whether both stores a reconciliation reads from are configured."""
    return ddb_environment_v2_wrapper.is_enabled and ddb_identity_wrapper.is_enabled


def is_reconciliation_enabled(organisation: "Organisation") -> bool:
    """Resolve the per-org identity override reconciliation flag, default False."""
    return get_openfeature_client().get_boolean_value(
        RECONCILIATION_FLAG_NAME,
        default_value=False,
        evaluation_context=organisation.openfeature_evaluation_context,
    )


def iter_environments_to_reconcile() -> Generator[Environment, None, None]:
    """Yield the Edge environments whose organisation has reconciliation enabled."""
    environments = (
        Environment.objects.filter(project__enable_dynamo_db=True)
        .select_related("project__organisation")
        .order_by("project__organisation_id", "id")
    )
    enabled_by_organisation_id: dict[int, bool] = {}
    for environment in environments.iterator():
        organisation = environment.project.organisation
        if organisation.id not in enabled_by_organisation_id:
            enabled_by_organisation_id[organisation.id] = is_reconciliation_enabled(
                organisation
            )
        if enabled_by_organisation_id[organisation.id]:
            yield environment


def iter_orphaned_identity_overrides(
    environment: Environment,
) -> Generator[OrphanedIdentityOverride, None, None]:
    """Yield the environment's identity overrides that its identities no longer have."""
    override_documents = (
        ddb_environment_v2_wrapper.iter_identity_overrides_by_environment_id(
            environment_id=environment.id,
            projection_expression_attributes=[
                "document_key",
                "identifier",
                "identity_uuid",
                "feature_state.feature",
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
            identity_document = identity_documents.get(composite_key)
            for override_document in documents_by_identifier[identifier]:
                feature = override_document["feature_state"]["feature"]
                if reason := _get_orphaned_identity_override_reason(
                    override_document=override_document,
                    identity_document=identity_document,
                ):
                    yield OrphanedIdentityOverride(
                        document_key=override_document["document_key"],
                        identifier=identifier,
                        identity_uuid=override_document["identity_uuid"],
                        featurestate_uuid=override_document["feature_state"][
                            "featurestate_uuid"
                        ],
                        feature_id=int(feature["id"]),
                        feature_name=feature["name"],
                        reason=reason,
                    )


def reconcile_identity_overrides(environment: Environment) -> ReconciliationSummary:
    """
    Delete the environment's identity overrides that its identities no longer have.

    An override rewritten between being classified and being deleted is left in
    place, so that a repair cannot lose a write the way the bug it repairs does.
    """
    log: structlog.BoundLogger = logger.bind(  # type: ignore[assignment]
        environment__id=environment.id,
    )
    log.info("identity_override.reconciliation_started")

    reasons: Counter[str] = Counter()
    deleted_count = skipped_count = 0

    for orphaned_identity_override in iter_orphaned_identity_overrides(environment):
        reasons[orphaned_identity_override.reason.value] += 1
        if ddb_environment_v2_wrapper.delete_identity_override_if_unchanged(
            environment_id=environment.id,
            document_key=orphaned_identity_override.document_key,
            featurestate_uuid=orphaned_identity_override.featurestate_uuid,
        ):
            deleted_count += 1
        else:
            skipped_count += 1
            log.info(
                "identity_override.delete_skipped",
                document_key=orphaned_identity_override.document_key,
            )

    summary = ReconciliationSummary(
        orphaned_count=sum(reasons.values()),
        deleted_count=deleted_count,
        skipped_count=skipped_count,
        reasons=dict(reasons),
    )
    log.info(
        "identity_override.reconciliation_finished",
        orphaned__count=summary.orphaned_count,
        deleted__count=summary.deleted_count,
        skipped__count=summary.skipped_count,
        reasons=summary.reasons,
    )
    return summary


def _get_orphaned_identity_override_reason(
    override_document: dict[str, Any],
    identity_document: dict[str, Any] | None,
) -> OrphanedIdentityOverrideReason | None:
    if identity_document is None:
        return OrphanedIdentityOverrideReason.IDENTITY_DELETED
    if identity_document["identity_uuid"] != override_document["identity_uuid"]:
        return OrphanedIdentityOverrideReason.IDENTITY_UUID_CHANGED
    overridden_feature_ids = {
        int(feature_state["feature"]["id"])
        for feature_state in identity_document.get("identity_features") or []
    }
    if int(override_document["feature_state"]["feature"]["id"]) not in (
        overridden_feature_ids
    ):
        return OrphanedIdentityOverrideReason.OVERRIDE_REMOVED
    return None
