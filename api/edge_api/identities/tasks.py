import logging
import typing
from datetime import timedelta

from common.core.utils import is_saas
from django.utils import timezone
from task_processor.decorators import (
    register_recurring_task,
    register_task_handler,
)
from task_processor.models import Task, TaskPriority

from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from edge_api.identities.edge_request_forwarder import (
    forward_identity_request as forward_identity_request_service,
)
from edge_api.identities.edge_request_forwarder import (
    forward_trait_request as forward_trait_request_service,
)
from edge_api.identities.edge_request_forwarder import (
    forward_trait_requests as forward_trait_requests_service,
)
from edge_api.identities.orphaned_overrides import (
    identity_overrides_reconcilable,
    iter_environments_to_reconcile,
    reconcile_identity_overrides,
)
from edge_api.identities.types import FeatureStateChangeDetails, IdentityChangeset
from environments.dynamodb import DynamoEnvironmentV2Wrapper
from environments.models import Environment, Webhook
from features.models import Feature, FeatureState
from users.models import FFAdminUser
from util.engine_models.identities.models import IdentityModel
from util.mappers import map_identity_changeset_to_identity_override_changeset
from webhooks.webhooks import WebhookEventType, call_environment_webhooks

logger = logging.getLogger(__name__)

IDENTITY_OVERRIDES_SYNC_MAX_ATTEMPTS = 5


@register_task_handler()
def call_environment_webhook_for_feature_state_change(  # type: ignore[no-untyped-def]
    feature_id: int,
    environment_api_key: str,
    identity_id: typing.Union[id, str],  # type: ignore[valid-type]
    identity_identifier: str,
    timestamp: str,
    changed_by_user_id: int = None,  # type: ignore[assignment] # deprecated(use changed_by)
    changed_by: str = None,  # type: ignore[assignment]
    new_enabled_state: bool = None,  # type: ignore[assignment]
    new_value: typing.Union[bool, int, str] = None,  # type: ignore[assignment]
    previous_enabled_state: bool = None,  # type: ignore[assignment]
    previous_value: typing.Union[bool, int, str] = None,  # type: ignore[assignment]
):
    environment = Environment.objects.get(api_key=environment_api_key)
    if not environment.webhooks.filter(enabled=True).exists():
        logger.debug(
            "No webhooks exist for environment %d. Not calling webhooks.",
            environment.id,
        )
        return

    feature = Feature.objects.get(id=feature_id)
    if changed_by_user_id:
        changed_by = FFAdminUser.objects.get(id=changed_by_user_id).email

    data = {
        "changed_by": changed_by,
        "timestamp": timestamp,
        "new_state": None,
    }

    if previous_enabled_state is not None:
        data["previous_state"] = Webhook.generate_webhook_feature_state_data(  # type: ignore[assignment]
            feature=feature,
            environment=environment,
            identity_id=identity_id,
            identity_identifier=identity_identifier,
            enabled=previous_enabled_state,
            value=previous_value,
        )

    if new_enabled_state is not None:
        data["new_state"] = Webhook.generate_webhook_feature_state_data(  # type: ignore[assignment]
            feature=feature,
            environment=environment,
            identity_id=identity_id,
            identity_identifier=identity_identifier,
            enabled=new_enabled_state,
            value=new_value,
        )

    event_type = (
        WebhookEventType.FLAG_DELETED
        if new_enabled_state is None
        else WebhookEventType.FLAG_UPDATED
    )

    call_environment_webhooks(environment.id, data, event_type=event_type.value)


@register_task_handler(priority=TaskPriority.HIGH)
def sync_identity_document_features(identity_uuid: str):  # type: ignore[no-untyped-def]
    from .models import EdgeIdentity

    identity = EdgeIdentity.from_identity_document(
        EdgeIdentity.dynamo_wrapper.get_item_from_uuid(identity_uuid)
    )

    valid_feature_names = set(
        FeatureState.objects.filter(
            environment__api_key=identity.environment_api_key
        ).values_list("feature__name", flat=True)
    )

    identity.synchronise_features(valid_feature_names)
    identity.save()


@register_task_handler()
def generate_audit_log_records(
    environment_api_key: str,
    identifier: str,
    identity_uuid: str,
    changes: IdentityChangeset,
    user_id: int | None = None,
    master_api_key_id: int | None = None,
) -> None:
    audit_records = []

    feature_override_changes = changes["feature_overrides"]
    if not feature_override_changes:
        return

    environment = Environment.objects.select_related(
        "project", "project__organisation"
    ).get(api_key=environment_api_key)

    for feature_name, change_details in feature_override_changes.items():
        action = {"+": "created", "-": "deleted", "~": "updated"}.get(
            change_details["change_type"]
        )
        log = f"Feature override {action} for feature '{feature_name}' and identity '{identifier}'"
        audit_records.append(
            AuditLog(
                project=environment.project,
                environment=environment,
                log=log,
                author_id=user_id,
                related_object_type=RelatedObjectType.EDGE_IDENTITY.name,
                related_object_uuid=identity_uuid,
                master_api_key_id=master_api_key_id,
                created_date=timezone.now(),
            )
        )

    AuditLog.objects.bulk_create(audit_records)


@register_task_handler()
def update_flagsmith_environments_v2_identity_overrides(
    environment_api_key: str,
    identity_uuid: str,
    identifier: str,
    changes: IdentityChangeset,
) -> None:
    from .models import EdgeIdentity

    feature_override_changes = changes["feature_overrides"]
    if not feature_override_changes:
        return

    environment = Environment.objects.get(api_key=environment_api_key)
    dynamodb_wrapper_v2 = DynamoEnvironmentV2Wrapper()

    if not EdgeIdentity.dynamo_wrapper.is_enabled:
        _write_identity_override_changes(
            dynamodb_wrapper_v2=dynamodb_wrapper_v2,
            environment=environment,
            identity_uuid=identity_uuid,
            identifier=identifier,
            changes=changes,
        )
        return

    # Tasks for one identity can interleave, so after writing, re-read the
    # document and write again until what we wrote is still current.
    current_changes = _get_current_identity_changeset(
        environment=environment,
        identity_uuid=identity_uuid,
        identifier=identifier,
        changes=changes,
    )
    for _ in range(IDENTITY_OVERRIDES_SYNC_MAX_ATTEMPTS):
        _write_identity_override_changes(
            dynamodb_wrapper_v2=dynamodb_wrapper_v2,
            environment=environment,
            identity_uuid=identity_uuid,
            identifier=identifier,
            changes=current_changes,
        )
        latest_changes = _get_current_identity_changeset(
            environment=environment,
            identity_uuid=identity_uuid,
            identifier=identifier,
            changes=changes,
        )
        if latest_changes == current_changes:
            return
        current_changes = latest_changes

    # Write the newest state we read so the overrides are not left behind it,
    # then fail so the task is reported as not confirmed.
    _write_identity_override_changes(
        dynamodb_wrapper_v2=dynamodb_wrapper_v2,
        environment=environment,
        identity_uuid=identity_uuid,
        identifier=identifier,
        changes=current_changes,
    )
    raise RuntimeError(
        f"Identity overrides for identity {identity_uuid} kept changing while syncing"
    )


def _write_identity_override_changes(
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    environment: Environment,
    identity_uuid: str,
    identifier: str,
    changes: IdentityChangeset,
) -> None:
    identity_override_changeset = map_identity_changeset_to_identity_override_changeset(
        identity_changeset=changes,
        identity_uuid=identity_uuid,
        environment_api_key=environment.api_key,
        environment_id=environment.id,
        identifier=identifier,
    )
    dynamodb_wrapper_v2.update_identity_overrides(identity_override_changeset)


def _get_current_identity_changeset(
    environment: Environment,
    identity_uuid: str,
    identifier: str,
    changes: IdentityChangeset,
) -> IdentityChangeset:
    from .models import EdgeIdentity
    from .utils import generate_change_dict

    identity_document = EdgeIdentity.dynamo_wrapper.table.get_item(  # type: ignore[union-attr]
        Key={
            "composite_key": IdentityModel.generate_composite_key(
                environment.api_key, identifier
            )
        },
        ConsistentRead=True,
    ).get("Item")
    edge_identity = None
    if identity_document and str(identity_document["identity_uuid"]) == identity_uuid:
        edge_identity = EdgeIdentity.from_identity_document(identity_document)

    feature_override_changes: dict[str, FeatureStateChangeDetails] = {}
    for feature_name, change_details in changes["feature_overrides"].items():
        queued_feature_state = change_details.get("new") or change_details["old"]
        current_feature_state = (
            edge_identity.get_feature_state_by_feature_name_or_id(
                queued_feature_state["feature"]["id"]
            )
            if edge_identity
            else None
        )
        if edge_identity and current_feature_state:
            feature_override_changes[feature_name] = generate_change_dict(
                change_type="~",
                edge_identity=edge_identity,
                environment=environment,
                new=current_feature_state,
            )
        else:
            feature_override_changes[feature_name] = {
                "change_type": "-",
                "old": queued_feature_state,
            }

    return {"feature_overrides": feature_override_changes}


@register_task_handler()
def delete_environments_v2_identity_overrides_by_feature(feature_id: int) -> None:
    dynamodb_wrapper_v2 = DynamoEnvironmentV2Wrapper()

    feature = Feature.objects.all_with_deleted().get(id=feature_id)
    for environment in feature.project.environments.all():
        dynamodb_wrapper_v2.delete_identity_overrides(
            environment_id=environment.id, feature_id=feature_id
        )


forward_identity_request = register_task_handler(
    queue_size=2000,
    priority=TaskPriority.LOW,
)(forward_identity_request_service)

forward_trait_request = register_task_handler(
    queue_size=2000,
    priority=TaskPriority.LOW,
)(forward_trait_request_service)

forward_trait_requests = register_task_handler(
    queue_size=1000,
    priority=TaskPriority.LOW,
)(forward_trait_requests_service)


@register_task_handler(
    # An environment's overrides are unbounded, and every one is classified.
    timeout=timedelta(hours=1),
)
def reconcile_environment_identity_overrides(environment_id: int) -> None:
    """Delete one environment's identity overrides that its identities no longer have."""
    if environment := Environment.objects.filter(id=environment_id).first():
        reconcile_identity_overrides(environment)


def enqueue_identity_override_reconciliations() -> None:
    """Queue a reconciliation per environment whose organisation has it enabled."""
    if not identity_overrides_reconcilable():
        return

    for environment in iter_environments_to_reconcile():
        if Task.objects.filter(
            task_identifier=reconcile_environment_identity_overrides.task_identifier,
            completed=False,
            num_failures__lt=3,
            serialized_args=Task.serialize_data((environment.id,)),
        ).exists():
            continue
        reconcile_environment_identity_overrides.delay(args=(environment.id,))


# Only SaaS carries the schedule; elsewhere the management command covers a one-off repair.
if is_saas():  # pragma: no cover

    @register_recurring_task(
        run_every=timedelta(hours=24),
        timeout=timedelta(minutes=5),
    )
    def schedule_identity_override_reconciliations() -> None:
        """Queue each environment's sweep separately, as four consecutive
        failures disable a recurring task for good."""
        enqueue_identity_override_reconciliations()
