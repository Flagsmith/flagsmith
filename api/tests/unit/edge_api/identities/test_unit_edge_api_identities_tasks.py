from copy import deepcopy
from typing import Any

import pytest
from django.utils import timezone
from freezegun import freeze_time
from mypy_boto3_dynamodb.service_resource import Table
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from task_processor.models import Task
from task_processor.task_run_method import TaskRunMethod

from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from edge_api.identities.tasks import (
    call_environment_webhook_for_feature_state_change,
    enqueue_identity_override_reconciliations,
    generate_audit_log_records,
    reconcile_environment_identity_overrides,
    sync_identity_document_features,
    update_flagsmith_environments_v2_identity_overrides,
)
from environments.dynamodb import (
    DynamoEnvironmentV2Wrapper,
    DynamoIdentityWrapper,
)
from environments.dynamodb.types import (
    IdentityOverridesV2Changeset,
    IdentityOverrideV2,
)
from environments.identities.models import Identity
from environments.models import Environment, Webhook
from features.models import Feature
from tests.types import EnableFeaturesFixture, OrphanedOverrideCase
from users.models import FFAdminUser
from webhooks.webhooks import WebhookEventType


@pytest.mark.parametrize(
    "new_enabled_state, new_value",
    ((True, "foo"), (False, "foo"), (True, None), (False, None)),
)
def test_call_environment_webhook_for_feature_state_change__new_state_only__calls_webhook_with_new_state(  # type: ignore[no-untyped-def]  # noqa: E501
    mocker, environment, feature, identity, admin_user, new_value, new_enabled_state
):
    # Given
    mock_call_environment_webhooks = mocker.patch(
        "edge_api.identities.tasks.call_environment_webhooks"
    )
    Webhook.objects.create(environment=environment, url="https://foo.com/webhook")

    mock_feature_state_data = mocker.MagicMock()
    mock_generate_webhook_feature_state_data = mocker.patch.object(
        Webhook,
        "generate_webhook_feature_state_data",
        return_value=mock_feature_state_data,
    )

    now_isoformat = timezone.now().isoformat()

    # When
    call_environment_webhook_for_feature_state_change(
        feature_id=feature.id,
        environment_api_key=environment.api_key,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        changed_by=str(admin_user),
        timestamp=now_isoformat,
        new_enabled_state=new_enabled_state,
        new_value=new_value,
    )

    # Then
    mock_call_environment_webhooks.assert_called_once()
    call_args = mock_call_environment_webhooks.call_args

    assert call_args[0][0] == environment.id
    assert call_args[1]["event_type"] == WebhookEventType.FLAG_UPDATED.value

    mock_generate_webhook_feature_state_data.assert_called_once_with(
        feature=feature,
        environment=environment,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        enabled=new_enabled_state,
        value=new_value,
    )
    data = call_args[0][1]
    assert data["new_state"] == mock_feature_state_data
    assert data["changed_by"] == admin_user.email
    assert data["timestamp"] == now_isoformat


def test_call_environment_webhook_for_feature_state_change__previous_state_only__calls_webhook_with_delete_event(  # type: ignore[no-untyped-def]  # noqa: E501
    mocker, environment, feature, identity, admin_user
):
    # Given
    mock_call_environment_webhooks = mocker.patch(
        "edge_api.identities.tasks.call_environment_webhooks"
    )
    Webhook.objects.create(environment=environment, url="https://foo.com/webhook")

    mock_feature_state_data = mocker.MagicMock()
    mock_generate_webhook_feature_state_data = mocker.patch.object(
        Webhook,
        "generate_webhook_feature_state_data",
        return_value=mock_feature_state_data,
    )

    now_isoformat = timezone.now().isoformat()
    previous_enabled_state = True
    previous_value = "foo"

    # When
    call_environment_webhook_for_feature_state_change(
        feature_id=feature.id,
        environment_api_key=environment.api_key,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        changed_by=str(admin_user),
        timestamp=now_isoformat,
        previous_enabled_state=previous_enabled_state,
        previous_value=previous_value,
    )

    # Then
    mock_call_environment_webhooks.assert_called_once()
    call_args = mock_call_environment_webhooks.call_args

    assert call_args[0][0] == environment.id
    assert call_args[1]["event_type"] == WebhookEventType.FLAG_DELETED.value

    mock_generate_webhook_feature_state_data.assert_called_once_with(
        feature=feature,
        environment=environment,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        enabled=previous_enabled_state,
        value=previous_value,
    )
    data = call_args[0][1]
    assert data["previous_state"] == mock_feature_state_data
    assert data["changed_by"] == admin_user.email
    assert data["timestamp"] == now_isoformat


def test_call_environment_webhook_for_feature_state_change__changed_by_user_id__resolves_user_email(
    mocker: MockerFixture,
    environment: Environment,
    feature: Feature,
    identity: Identity,
    admin_user: FFAdminUser,
) -> None:
    # Given
    mock_call_environment_webhooks = mocker.patch(
        "edge_api.identities.tasks.call_environment_webhooks"
    )
    Webhook.objects.create(environment=environment, url="https://foo.com/webhook")

    mock_feature_state_data = mocker.MagicMock()
    mock_generate_webhook_feature_state_data = mocker.patch.object(
        Webhook,
        "generate_webhook_feature_state_data",
        return_value=mock_feature_state_data,
    )

    now_isoformat = timezone.now().isoformat()
    previous_enabled_state = True
    previous_value = "foo"

    # When
    call_environment_webhook_for_feature_state_change(
        feature_id=feature.id,
        environment_api_key=environment.api_key,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        changed_by_user_id=admin_user.id,
        timestamp=now_isoformat,
        previous_enabled_state=previous_enabled_state,
        previous_value=previous_value,
    )

    # Then
    mock_call_environment_webhooks.assert_called_once()
    mock_generate_webhook_feature_state_data.assert_called_once_with(
        feature=feature,
        environment=environment,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        enabled=previous_enabled_state,
        value=previous_value,
    )


@pytest.mark.parametrize(
    "previous_enabled_state, previous_value, new_enabled_state, new_value",
    (
        (True, None, True, "foo"),
        (True, "foo", False, "foo"),
        (True, "foo", True, "bar"),
        (True, None, False, None),
        (False, None, True, None),
    ),
)
def test_call_environment_webhook_for_feature_state_change__both_states__calls_webhook_with_update_event(  # type: ignore[no-untyped-def]  # noqa: E501
    mocker,
    environment,
    feature,
    identity,
    admin_user,
    previous_enabled_state,
    previous_value,
    new_enabled_state,
    new_value,
):
    # Given
    mock_call_environment_webhooks = mocker.patch(
        "edge_api.identities.tasks.call_environment_webhooks"
    )
    Webhook.objects.create(environment=environment, url="https://foo.com/webhook")

    mock_feature_state_data = mocker.MagicMock()
    mock_generate_webhook_feature_state_data = mocker.patch.object(
        Webhook,
        "generate_webhook_feature_state_data",
        return_value=mock_feature_state_data,
    )

    now_isoformat = timezone.now().isoformat()

    # When
    call_environment_webhook_for_feature_state_change(
        feature_id=feature.id,
        environment_api_key=environment.api_key,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        changed_by=str(admin_user),
        timestamp=now_isoformat,
        previous_enabled_state=previous_enabled_state,
        previous_value=previous_value,
        new_enabled_state=new_enabled_state,
        new_value=new_value,
    )

    # Then
    mock_call_environment_webhooks.assert_called_once()
    call_args = mock_call_environment_webhooks.call_args

    assert call_args[0][0] == environment.id
    assert call_args[1]["event_type"] == WebhookEventType.FLAG_UPDATED.value

    assert mock_generate_webhook_feature_state_data.call_count == 2
    mock_generate_data_calls = mock_generate_webhook_feature_state_data.call_args_list

    assert mock_generate_data_calls[0][1] == {
        "feature": feature,
        "environment": environment,
        "identity_id": identity.id,
        "identity_identifier": identity.identifier,
        "enabled": previous_enabled_state,
        "value": previous_value,
    }

    assert mock_generate_data_calls[1][1] == {
        "feature": feature,
        "environment": environment,
        "identity_id": identity.id,
        "identity_identifier": identity.identifier,
        "enabled": new_enabled_state,
        "value": new_value,
    }

    data = call_args[0][1]
    assert data["previous_state"] == mock_feature_state_data
    assert data["new_state"] == mock_feature_state_data
    assert data["changed_by"] == admin_user.email
    assert data["timestamp"] == now_isoformat


def test_call_environment_webhook_for_feature_state_change__no_enabled_webhooks__does_nothing(  # type: ignore[no-untyped-def]  # noqa: E501
    mocker, environment, feature, identity, admin_user
):
    # Given
    mock_call_environment_webhooks = mocker.patch(
        "edge_api.identities.tasks.call_environment_webhooks"
    )
    Webhook.objects.create(
        environment=environment, url="https://foo.com/webhook", enabled=False
    )
    now_isoformat = timezone.now().isoformat()

    # When
    call_environment_webhook_for_feature_state_change(
        feature_id=feature.id,
        environment_api_key=environment.api_key,
        identity_id=identity.id,
        identity_identifier=identity.identifier,
        changed_by=str(admin_user),
        timestamp=now_isoformat,
        new_enabled_state=True,
        new_value="foo",
    )

    # Then
    mock_call_environment_webhooks.assert_not_called()


def test_sync_identity_document_features__deleted_feature_exists__removes_deleted_feature(  # type: ignore[no-untyped-def]  # noqa: E501
    edge_identity_dynamo_wrapper_mock,
    identity_document_without_fs,
    environment,
    feature,
):
    # Given
    identity_document = deepcopy(identity_document_without_fs)
    identity_uuid = identity_document["identity_uuid"]

    # let's add a feature to the identity that is not in the environment
    identity_document["identity_features"].append(
        {
            "feature_state_value": "feature_1_value",
            "featurestate_uuid": "4a8fbe06-d4cd-4686-a184-d924844bb422",
            "django_id": 1,
            "dashboard_alias": None,
            "feature": {
                "name": "feature_that_does_not_exists",
                "type": "STANDARD",
                "id": 99,
            },
            "enabled": True,
        }
    )
    edge_identity_dynamo_wrapper_mock.get_item_from_uuid.return_value = (
        identity_document_without_fs
    )

    # When
    sync_identity_document_features(identity_uuid)

    # Then
    edge_identity_dynamo_wrapper_mock.get_item_from_uuid.assert_called_with(
        identity_uuid
    )
    edge_identity_dynamo_wrapper_mock.put_item.assert_called_with(
        identity_document_without_fs
    )


@pytest.mark.parametrize(
    "changes, identifier, expected_log_message",
    (
        (
            {
                "feature_overrides": {
                    "test_feature": {
                        "change_type": "~",
                        "old": {"enabled": False, "feature_state_value": None},
                        "new": {"enabled": True, "feature_state_value": None},
                    }
                }
            },
            "identifier",
            "Feature override updated for feature 'test_feature' and identity 'identifier'",
        ),
        (
            {
                "feature_overrides": {
                    "test_feature": {
                        "change_type": "+",
                        "new": {"enabled": True, "feature_state_value": None},
                    }
                }
            },
            "identifier",
            "Feature override created for feature 'test_feature' and identity 'identifier'",
        ),
        (
            {
                "feature_overrides": {
                    "test_feature": {
                        "change_type": "-",
                        "old": {"enabled": True, "feature_state_value": None},
                    }
                }
            },
            "identifier",
            "Feature override deleted for feature 'test_feature' and identity 'identifier'",
        ),
    ),
)
def test_generate_audit_log_records__feature_override_changes__creates_expected_audit_log(  # type: ignore[no-untyped-def]  # noqa: E501
    changes, identifier, expected_log_message, db, environment, admin_user
):
    # Given
    identity_uuid = "a35a02f2-fefd-4932-8f5c-e84a0bf542c7"

    # When
    generate_audit_log_records(
        environment_api_key=environment.api_key,
        identifier=identifier,
        identity_uuid=identity_uuid,
        user_id=admin_user.id,
        changes=changes,
    )

    # Then
    assert AuditLog.objects.filter(
        log=expected_log_message,
        related_object_type=RelatedObjectType.EDGE_IDENTITY.name,
        related_object_uuid=identity_uuid,
        environment=environment,
    ).exists()


@freeze_time("2023-01-01T00:00:00Z")
def test_update_flagsmith_environments_v2_identity_overrides__changes_provided__updates_dynamo(
    mocker: MockerFixture,
    environment: Environment,
) -> None:
    # Given
    dynamodb_wrapper_v2_cls_mock = mocker.patch(
        "edge_api.identities.tasks.DynamoEnvironmentV2Wrapper"
    )
    dynamodb_wrapper_v2_mock = dynamodb_wrapper_v2_cls_mock.return_value
    identity_uuid = "a35a02f2-fefd-4932-8f5c-e84a0bf542c7"
    identifier = "identity1"
    changes = {
        "feature_overrides": {
            "test_feature": {
                "change_type": "~",
                "old": {
                    "enabled": False,
                    "feature_state_value": None,
                    "featurestate_uuid": "0729f130-8caa-4106-aa5c-95a6d15e820f",
                    "feature": {"id": 1, "name": "test_feature", "type": "STANDARD"},
                },
                "new": {
                    "enabled": True,
                    "feature_state_value": "updated",
                    "featurestate_uuid": "0729f130-8caa-4106-aa5c-95a6d15e820f",
                    "feature": {"id": 1, "name": "test_feature", "type": "STANDARD"},
                },
            },
            "test_feature2": {
                "change_type": "+",
                "new": {
                    "enabled": True,
                    "feature_state_value": "new",
                    "featurestate_uuid": "726c833a-5c9b-4c2c-954c-ddc46dd50bbb",
                    "feature": {"id": 2, "name": "test_feature2", "type": "STANDARD"},
                },
            },
            "test_feature3": {
                "change_type": "-",
                "old": {
                    "enabled": True,
                    "feature_state_value": "deleted",
                    "featurestate_uuid": "80f6dbdd-97c0-47de-9333-cd1e1c100713",
                    "feature": {"id": 3, "name": "test_feature3", "type": "STANDARD"},
                },
            },
        }
    }
    expected_identity_overrides_changeset = IdentityOverridesV2Changeset(
        to_delete=[
            IdentityOverrideV2.parse_obj(
                {
                    "document_key": f"identity_override:3:{identity_uuid}",
                    "environment_id": str(environment.id),
                    "environment_api_key": environment.api_key,
                    "identifier": identifier,
                    "identity_uuid": identity_uuid,
                    "feature_state": {
                        "enabled": True,
                        "feature_state_value": "deleted",
                        "featurestate_uuid": "80f6dbdd-97c0-47de-9333-cd1e1c100713",
                        "feature": {
                            "id": 3,
                            "name": "test_feature3",
                            "type": "STANDARD",
                        },
                    },
                }
            )
        ],
        to_put=[
            IdentityOverrideV2.parse_obj(
                {
                    "document_key": f"identity_override:1:{identity_uuid}",
                    "environment_id": str(environment.id),
                    "environment_api_key": environment.api_key,
                    "identifier": identifier,
                    "identity_uuid": identity_uuid,
                    "feature_state": {
                        "enabled": True,
                        "feature_state_value": "updated",
                        "featurestate_uuid": "0729f130-8caa-4106-aa5c-95a6d15e820f",
                        "feature": {
                            "id": 1,
                            "name": "test_feature",
                            "type": "STANDARD",
                        },
                    },
                }
            ),
            IdentityOverrideV2.parse_obj(
                {
                    "document_key": f"identity_override:2:{identity_uuid}",
                    "environment_id": str(environment.id),
                    "environment_api_key": environment.api_key,
                    "identifier": identifier,
                    "identity_uuid": identity_uuid,
                    "feature_state": {
                        "enabled": True,
                        "feature_state_value": "new",
                        "featurestate_uuid": "726c833a-5c9b-4c2c-954c-ddc46dd50bbb",
                        "feature": {
                            "id": 2,
                            "name": "test_feature2",
                            "type": "STANDARD",
                        },
                    },
                }
            ),
        ],
    )

    # When
    update_flagsmith_environments_v2_identity_overrides(
        environment_api_key=environment.api_key,
        identity_uuid=identity_uuid,
        changes=changes,  # type: ignore[arg-type]
        identifier=identifier,
    )

    # Then
    dynamodb_wrapper_v2_mock.update_identity_overrides.assert_called_once_with(
        expected_identity_overrides_changeset,
    )


def test_update_flagsmith_environments_v2_identity_overrides__override_re_added_before_removal_writes__keeps_override(
    mocker: MockerFixture,
    environment: Environment,
    feature: Feature,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
) -> None:
    # Given
    mocker.patch(
        "edge_api.identities.models.EdgeIdentity.dynamo_wrapper",
        dynamodb_identity_wrapper,
    )
    mocker.patch(
        "edge_api.identities.tasks.DynamoEnvironmentV2Wrapper",
        return_value=dynamodb_wrapper_v2,
    )
    identity_uuid = "a35a02f2-fefd-4932-8f5c-e84a0bf542c7"
    identifier = "identity1"
    removed_feature_state = {
        "enabled": False,
        "feature_state_value": "removed",
        "featurestate_uuid": "0729f130-8caa-4106-aa5c-95a6d15e820f",
        "feature": {"id": feature.id, "name": feature.name, "type": "STANDARD"},
    }
    re_added_feature_state = {
        "enabled": True,
        "feature_state_value": "re-added",
        "featurestate_uuid": "726c833a-5c9b-4c2c-954c-ddc46dd50bbb",
        "feature": {"id": feature.id, "name": feature.name, "type": "STANDARD"},
    }
    identity_document = {
        "composite_key": f"{environment.api_key}_{identifier}",
        "identifier": identifier,
        "environment_api_key": environment.api_key,
        "identity_uuid": identity_uuid,
        "identity_features": [],
        "identity_traits": [],
        "created_date": "2023-01-01T00:00:00+00:00",
        "django_id": None,
    }
    # The identity document holds the state after the override was removed
    dynamodb_identity_wrapper.put_item(identity_document)

    real_update_identity_overrides = dynamodb_wrapper_v2.update_identity_overrides
    re_added: list[bool] = []

    def re_add_override_then_update(changeset: IdentityOverridesV2Changeset) -> None:
        # After the removal task has read the identity document but before it
        # writes, the override is re-added and that task finishes first
        if not re_added:
            re_added.append(True)
            dynamodb_identity_wrapper.put_item(
                {**identity_document, "identity_features": [re_added_feature_state]}
            )
            update_flagsmith_environments_v2_identity_overrides(
                environment_api_key=environment.api_key,
                identity_uuid=identity_uuid,
                identifier=identifier,
                changes={
                    "feature_overrides": {
                        feature.name: {
                            "change_type": "+",
                            "new": re_added_feature_state,
                        },
                    }
                },
            )
        real_update_identity_overrides(changeset)

    mocker.patch.object(
        dynamodb_wrapper_v2,
        "update_identity_overrides",
        side_effect=re_add_override_then_update,
    )

    # When
    update_flagsmith_environments_v2_identity_overrides(
        environment_api_key=environment.api_key,
        identity_uuid=identity_uuid,
        identifier=identifier,
        changes={
            "feature_overrides": {
                feature.name: {"change_type": "-", "old": removed_feature_state},
            }
        },
    )

    # Then
    identity_overrides = dynamodb_wrapper_v2.get_identity_overrides_by_environment_id(
        environment_id=environment.id,
        feature_id=feature.id,
    )
    assert len(identity_overrides) == 1
    assert identity_overrides[0]["feature_state"]["enabled"] is True
    assert identity_overrides[0]["feature_state"]["feature_state_value"] == "re-added"


def test_update_flagsmith_environments_v2_identity_overrides__identity_keeps_changing__writes_latest_and_raises(
    mocker: MockerFixture,
    environment: Environment,
    feature: Feature,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
) -> None:
    # Given
    mocker.patch(
        "edge_api.identities.models.EdgeIdentity.dynamo_wrapper",
        dynamodb_identity_wrapper,
    )
    mocker.patch(
        "edge_api.identities.tasks.DynamoEnvironmentV2Wrapper",
        return_value=dynamodb_wrapper_v2,
    )
    identity_uuid = "a35a02f2-fefd-4932-8f5c-e84a0bf542c7"
    identifier = "identity1"

    def feature_state(value: str) -> dict[str, Any]:
        return {
            "enabled": True,
            "feature_state_value": value,
            "featurestate_uuid": "0729f130-8caa-4106-aa5c-95a6d15e820f",
            "feature": {"id": feature.id, "name": feature.name, "type": "STANDARD"},
        }

    identity_document = {
        "composite_key": f"{environment.api_key}_{identifier}",
        "identifier": identifier,
        "environment_api_key": environment.api_key,
        "identity_uuid": identity_uuid,
        "identity_features": [feature_state("value-0")],
        "identity_traits": [],
        "created_date": "2023-01-01T00:00:00+00:00",
        "django_id": None,
    }
    dynamodb_identity_wrapper.put_item(identity_document)

    real_update_identity_overrides = dynamodb_wrapper_v2.update_identity_overrides
    max_attempts = 5
    writes: list[IdentityOverridesV2Changeset] = []

    def change_identity_then_update(changeset: IdentityOverridesV2Changeset) -> None:
        # Another change lands on the identity during each of the bounded attempts
        writes.append(changeset)
        if len(writes) <= max_attempts:
            dynamodb_identity_wrapper.put_item(
                {
                    **identity_document,
                    "identity_features": [feature_state(f"value-{len(writes)}")],
                }
            )
        real_update_identity_overrides(changeset)

    mocker.patch.object(
        dynamodb_wrapper_v2,
        "update_identity_overrides",
        side_effect=change_identity_then_update,
    )

    # When
    with pytest.raises(RuntimeError):
        update_flagsmith_environments_v2_identity_overrides(
            environment_api_key=environment.api_key,
            identity_uuid=identity_uuid,
            identifier=identifier,
            changes={
                "feature_overrides": {
                    feature.name: {
                        "change_type": "+",
                        "new": feature_state("value-0"),
                    },
                }
            },
        )

    # Then
    assert len(writes) == max_attempts + 1
    identity_overrides = dynamodb_wrapper_v2.get_identity_overrides_by_environment_id(
        environment_id=environment.id,
        feature_id=feature.id,
    )
    assert len(identity_overrides) == 1
    assert (
        identity_overrides[0]["feature_state"]["feature_state_value"]
        == f"value-{max_attempts}"
    )


def test_update_flagsmith_environments_v2_identity_overrides__no_overrides__call_expected(
    mocker: MockerFixture,
    environment: Environment,
) -> None:
    # Given
    dynamodb_wrapper_v2_cls_mock = mocker.patch(
        "edge_api.identities.tasks.DynamoEnvironmentV2Wrapper"
    )
    dynamodb_wrapper_v2_mock = dynamodb_wrapper_v2_cls_mock.return_value
    identity_uuid = "a35a02f2-fefd-4932-8f5c-e84a0bf542c7"
    identifier = "identity1"
    changes = {"feature_overrides": []}  # type: ignore[var-annotated]

    # When
    update_flagsmith_environments_v2_identity_overrides(
        environment_api_key=environment.api_key,
        identity_uuid=identity_uuid,
        changes=changes,  # type: ignore[arg-type]
        identifier=identifier,
    )

    # Then
    dynamodb_wrapper_v2_mock.update_identity_overrides.assert_not_called()


def test_enqueue_identity_override_reconciliations__flag_on__queues_each_environment(
    settings: SettingsWrapper,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamo_enabled_project_environment_one: Environment,
    dynamo_enabled_project_environment_two: Environment,
    enable_features: EnableFeaturesFixture,
) -> None:
    # Given
    enable_features("identity_override_reconciliation")
    settings.TASK_RUN_METHOD = TaskRunMethod.TASK_PROCESSOR

    # When
    enqueue_identity_override_reconciliations()

    # Then
    assert list(
        Task.objects.filter(
            task_identifier=reconcile_environment_identity_overrides.task_identifier,
        )
        .order_by("id")
        .values_list("serialized_args", flat=True)
    ) == [
        Task.serialize_data((dynamo_enabled_project_environment_one.id,)),
        Task.serialize_data((dynamo_enabled_project_environment_two.id,)),
    ]


def test_enqueue_identity_override_reconciliations__reconciliation_pending__queues_nothing(
    settings: SettingsWrapper,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamo_enabled_project_environment_one: Environment,
    enable_features: EnableFeaturesFixture,
) -> None:
    """
    An environment still being swept is not swept again on the next schedule.
    """
    # Given
    enable_features("identity_override_reconciliation")
    settings.TASK_RUN_METHOD = TaskRunMethod.TASK_PROCESSOR
    reconcile_environment_identity_overrides.delay(
        args=(dynamo_enabled_project_environment_one.id,)
    )

    # When
    enqueue_identity_override_reconciliations()

    # Then
    assert (
        Task.objects.filter(
            task_identifier=reconcile_environment_identity_overrides.task_identifier,
            serialized_args=Task.serialize_data(
                (dynamo_enabled_project_environment_one.id,)
            ),
        ).count()
        == 1
    )


def test_enqueue_identity_override_reconciliations__dynamodb_not_configured__queues_nothing(
    settings: SettingsWrapper,
    dynamo_enabled_project_environment_one: Environment,
    enable_features: EnableFeaturesFixture,
    mocker: MockerFixture,
) -> None:
    # Given
    enable_features("identity_override_reconciliation")
    settings.TASK_RUN_METHOD = TaskRunMethod.TASK_PROCESSOR
    mocker.patch.object(
        DynamoEnvironmentV2Wrapper,
        "is_enabled",
        new_callable=mocker.PropertyMock,
        return_value=False,
    )

    # When
    enqueue_identity_override_reconciliations()

    # Then
    assert not Task.objects.filter(
        task_identifier=reconcile_environment_identity_overrides.task_identifier,
    ).exists()


def test_reconcile_environment_identity_overrides__stale_overrides__deletes_them(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[OrphanedOverrideCase, str],
) -> None:
    # Given / When
    reconcile_environment_identity_overrides(environment.id)

    # Then
    assert len(flagsmith_environments_v2_table.scan()["Items"]) == 1


def test_reconcile_environment_identity_overrides__environment_deleted__does_nothing(
    db: None,
    mocker: MockerFixture,
) -> None:
    """
    An environment can be deleted between a sweep being queued and being run.
    """
    # Given
    reconcile_mock = mocker.patch(
        "edge_api.identities.tasks.reconcile_identity_overrides"
    )

    # When
    reconcile_environment_identity_overrides(99999)

    # Then
    reconcile_mock.assert_not_called()
