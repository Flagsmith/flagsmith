import uuid
from typing import Any, cast

import pytest
from django.core.management import CommandError, call_command
from mypy_boto3_dynamodb.service_resource import Table
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from environments.dynamodb import (
    DynamoEnvironmentV2Wrapper,
    DynamoIdentityWrapper,
)
from environments.dynamodb.types import IdentityOverrideV2
from environments.dynamodb.utils import (
    get_environments_v2_identity_override_document_key,
)
from environments.models import Environment
from features.models import Feature, FeatureState
from projects.models import Project
from util.engine_models.identities.models import IdentityModel
from util.mappers import (
    map_engine_identity_to_identity_document,
    map_feature_state_to_engine,
    map_identity_override_to_identity_override_document,
)

COMMAND = "delete_orphaned_identity_overrides"


def _put_identity_override(
    table: Table,
    environment: Environment,
    feature: Feature,
    identifier: str,
    identity_uuid: str,
) -> str:
    document = map_identity_override_to_identity_override_document(
        IdentityOverrideV2(
            environment_id=str(environment.id),
            environment_api_key=environment.api_key,
            document_key=get_environments_v2_identity_override_document_key(
                feature_id=feature.id,
                identity_uuid=identity_uuid,
            ),
            identifier=identifier,
            identity_uuid=identity_uuid,
            feature_state=map_feature_state_to_engine(
                FeatureState(
                    feature=feature,
                    enabled=True,
                    environment=environment,
                ),
            ),
        )
    )
    table.put_item(Item=document)
    return document["document_key"]  # type: ignore[return-value]


def _put_identity(
    table: Table,
    environment: Environment,
    feature: Feature | None,
    identifier: str,
    identity_uuid: str,
) -> None:
    identity = IdentityModel(
        identifier=identifier,
        environment_api_key=environment.api_key,
        identity_uuid=uuid.UUID(identity_uuid),
    )
    if feature:
        identity.identity_features.append(
            map_feature_state_to_engine(
                FeatureState(
                    feature=feature,
                    enabled=True,
                    environment=environment,
                ),
            )
        )
    table.put_item(Item=map_engine_identity_to_identity_document(identity))


def _get_featurestate_uuid(
    table: Table, environment: Environment, document_key: str
) -> str:
    item = table.get_item(
        Key={"environment_id": str(environment.id), "document_key": document_key}
    )["Item"]
    return str(cast(dict[str, Any], item["feature_state"])["featurestate_uuid"])


def _get_document_keys(table: Table, environment: Environment) -> set[str]:
    return {
        str(item["document_key"])
        for item in table.scan()["Items"]
        if str(item["environment_id"]) == str(environment.id)
    }


@pytest.fixture()
def orphaned_overrides(
    flagsmith_environments_v2_table: Table,
    flagsmith_identities_table: Table,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamo_enabled_project: Project,
    environment: Environment,
    feature: Feature,
) -> dict[str, str]:
    """
    Four identity overrides: one still valid, and one for each way of going stale.
    """
    document_keys = {}

    valid_uuid = str(uuid.uuid4())
    document_keys["valid"] = _put_identity_override(
        flagsmith_environments_v2_table, environment, feature, "valid", valid_uuid
    )
    _put_identity(flagsmith_identities_table, environment, feature, "valid", valid_uuid)

    # The identity was deleted, so no document exists for the identifier.
    document_keys["identity_deleted"] = _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "identity-deleted",
        str(uuid.uuid4()),
    )

    # The identifier was recreated, so it resolves to a different identity.
    document_keys["identity_uuid_changed"] = _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "uuid-changed",
        str(uuid.uuid4()),
    )
    _put_identity(
        flagsmith_identities_table,
        environment,
        feature,
        "uuid-changed",
        str(uuid.uuid4()),
    )

    # The same identity no longer overrides the feature.
    override_removed_uuid = str(uuid.uuid4())
    document_keys["override_removed"] = _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "override-removed",
        override_removed_uuid,
    )
    _put_identity(
        flagsmith_identities_table,
        environment,
        None,
        "override-removed",
        override_removed_uuid,
    )

    return document_keys


def test_delete_orphaned_identity_overrides__stale_overrides__deletes_only_stale(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[str, str],
    log: StructuredLogCapture,
) -> None:
    # Given
    assert len(_get_document_keys(flagsmith_environments_v2_table, environment)) == 4

    # When
    call_command(COMMAND, environment_id=environment.id)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == {
        orphaned_overrides["valid"]
    }
    assert log.events[-1] == {
        "level": "info",
        "event": "identity_override.reconciliation_finished",
        "environment__id": environment.id,
        "dry_run": False,
        "orphaned__count": 3,
        "deleted__count": 3,
        "skipped__count": 0,
        "reasons": {
            "identity_deleted": 1,
            "identity_uuid_changed": 1,
            "override_removed": 1,
        },
    }


def test_delete_orphaned_identity_overrides__dry_run__deletes_nothing(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[str, str],
    capsys: pytest.CaptureFixture[str],
    log: StructuredLogCapture,
) -> None:
    # Given / When
    call_command(COMMAND, environment_id=environment.id, dry_run=True)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == set(
        orphaned_overrides.values()
    )
    reported = capsys.readouterr().out
    assert "identity_deleted" in reported
    assert "identity_uuid_changed" in reported
    assert "override_removed" in reported
    assert orphaned_overrides["valid"] not in reported
    assert log.events[-1] == {
        "level": "info",
        "event": "identity_override.reconciliation_finished",
        "environment__id": environment.id,
        "dry_run": True,
        "orphaned__count": 3,
        "deleted__count": 0,
        "skipped__count": 0,
        "reasons": {
            "identity_deleted": 1,
            "identity_uuid_changed": 1,
            "override_removed": 1,
        },
    }


def test_delete_orphaned_identity_overrides__override_recreated__leaves_it_alone(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[str, str],
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    # Given - every delete loses the condition, as it would if the override had
    # been recreated between being read and being deleted
    mocker.patch(
        "edge_api.management.commands.delete_orphaned_identity_overrides"
        ".delete_orphaned_identity_override",
        return_value=False,
    )

    # When
    call_command(COMMAND, environment_id=environment.id)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == set(
        orphaned_overrides.values()
    )
    assert log.has("identity_override.delete_skipped", level="info")
    assert log.events[-1] == {
        "level": "info",
        "event": "identity_override.reconciliation_finished",
        "environment__id": environment.id,
        "dry_run": False,
        "orphaned__count": 3,
        "deleted__count": 0,
        "skipped__count": 3,
        "reasons": {
            "identity_deleted": 1,
            "identity_uuid_changed": 1,
            "override_removed": 1,
        },
    }


def test_delete_orphaned_identity_overrides__no_such_environment__raises_expected(
    db: None,
) -> None:
    # Given
    environment_id = 99999

    # When / Then
    with pytest.raises(
        CommandError, match=f"Environment {environment_id} does not exist"
    ):
        call_command(COMMAND, environment_id=environment_id)


def test_delete_orphaned_identity_overrides__override_recreated__skips_deletion(
    flagsmith_environments_v2_table: Table,
    flagsmith_identities_table: Table,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamo_enabled_project: Project,
    environment: Environment,
    feature: Feature,
) -> None:
    """
    An override recreated for the same identity between being classified and
    being deleted keeps its document key and identity uuid, so only the feature
    state uuid distinguishes it from the instance the caller meant to remove.
    """
    # Given
    identity_uuid = str(uuid.uuid4())
    document_key = _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "recreated",
        identity_uuid,
    )
    classified_featurestate_uuid = _get_featurestate_uuid(
        flagsmith_environments_v2_table, environment, document_key
    )

    # When - the identity re-adds the override, which writes a new feature state
    # to the same document
    _put_identity_override(
        flagsmith_environments_v2_table,
        environment,
        feature,
        "recreated",
        identity_uuid,
    )
    deleted = dynamodb_wrapper_v2.delete_identity_override_if_unchanged(
        environment_id=environment.id,
        document_key=document_key,
        featurestate_uuid=classified_featurestate_uuid,
    )

    # Then
    assert deleted is False
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == {
        document_key
    }


def test_delete_orphaned_identity_overrides__overrides_span_groups__deletes_all(
    flagsmith_environments_v2_table: Table,
    flagsmith_identities_table: Table,
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
    dynamo_enabled_project: Project,
    environment: Environment,
    feature: Feature,
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    """
    Overrides are keyed by feature then identity, so one identity's overrides
    can fall into different groups and be looked up more than once.
    """
    # Given - an identity with overrides on two features, and one override read
    # per group, so the two land in separate groups
    mocker.patch(
        "edge_api.identities.edge_identity_service.ORPHANED_OVERRIDE_GROUP_SIZE", 1
    )
    other_feature = Feature.objects.create(
        name="other_feature", project=dynamo_enabled_project
    )
    identity_uuid = str(uuid.uuid4())
    for override_feature in (feature, other_feature):
        _put_identity_override(
            flagsmith_environments_v2_table,
            environment,
            override_feature,
            "spans-groups",
            identity_uuid,
        )
    # The identity exists, but overrides neither feature
    _put_identity(
        flagsmith_identities_table, environment, None, "spans-groups", identity_uuid
    )

    # When
    call_command(COMMAND, environment_id=environment.id)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == set()
    assert log.events[-1] == {
        "level": "info",
        "event": "identity_override.reconciliation_finished",
        "environment__id": environment.id,
        "dry_run": False,
        "orphaned__count": 2,
        "deleted__count": 2,
        "skipped__count": 0,
        "reasons": {"override_removed": 2},
    }


def test_delete_orphaned_identity_overrides__dynamodb_not_configured__raises_expected(
    environment: Environment,
    mocker: MockerFixture,
) -> None:
    """
    Without DynamoDB there are no identity overrides to reconcile, and the
    stores the command reads cannot be reached at all.
    """
    # Given
    mocker.patch.object(
        DynamoEnvironmentV2Wrapper,
        "is_enabled",
        new_callable=mocker.PropertyMock,
        return_value=False,
    )

    # When / Then
    with pytest.raises(CommandError, match="DynamoDB is not configured"):
        call_command(COMMAND, environment_id=environment.id)
