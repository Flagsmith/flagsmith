from mypy_boto3_dynamodb.service_resource import Table
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from edge_api.identities.orphaned_overrides import (
    RECONCILIATION_FLAG_NAME,
    ReconciliationSummary,
    identity_overrides_reconcilable,
    is_reconciliation_enabled,
    iter_environments_to_reconcile,
    reconcile_identity_overrides,
)
from environments.dynamodb import (
    DynamoEnvironmentV2Wrapper,
    DynamoIdentityWrapper,
)
from environments.models import Environment
from organisations.models import Organisation
from projects.models import Project
from tests.types import EnableFeaturesFixture


def _get_document_keys(table: Table, environment: Environment) -> set[str]:
    return {
        str(item["document_key"])
        for item in table.scan()["Items"]
        if str(item["environment_id"]) == str(environment.id)
    }


def test_identity_overrides_reconcilable__dynamodb_configured__returns_true(
    dynamodb_wrapper_v2: DynamoEnvironmentV2Wrapper,
    dynamodb_identity_wrapper: DynamoIdentityWrapper,
) -> None:
    # Given / When / Then
    assert identity_overrides_reconcilable() is True


def test_identity_overrides_reconcilable__dynamodb_not_configured__returns_false(
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch.object(
        DynamoEnvironmentV2Wrapper,
        "is_enabled",
        new_callable=mocker.PropertyMock,
        return_value=False,
    )

    # When / Then
    assert identity_overrides_reconcilable() is False


def test_is_reconciliation_enabled__flag_off__returns_false(
    organisation: Organisation,
) -> None:
    # Given / When / Then
    assert is_reconciliation_enabled(organisation) is False


def test_is_reconciliation_enabled__flag_on__returns_true(
    organisation: Organisation,
    enable_features: EnableFeaturesFixture,
) -> None:
    # Given
    enable_features(RECONCILIATION_FLAG_NAME)

    # When / Then
    assert is_reconciliation_enabled(organisation) is True


def test_iter_environments_to_reconcile__flag_off__yields_nothing(
    dynamo_enabled_project_environment_one: Environment,
) -> None:
    # Given / When / Then
    assert list(iter_environments_to_reconcile()) == []


def test_iter_environments_to_reconcile__flag_on__yields_edge_environments_only(
    dynamo_enabled_project_environment_one: Environment,
    project_b: Project,
    enable_features: EnableFeaturesFixture,
) -> None:
    """
    Only Edge projects hold identity overrides in `environments_v2`.
    """
    # Given
    enable_features(RECONCILIATION_FLAG_NAME)
    Environment.objects.create(name="Core env", project=project_b)

    # When / Then
    assert list(iter_environments_to_reconcile()) == [
        dynamo_enabled_project_environment_one
    ]


def test_reconcile_identity_overrides__stale_overrides__deletes_only_stale(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[str, str],
    log: StructuredLogCapture,
) -> None:
    # Given
    assert len(_get_document_keys(flagsmith_environments_v2_table, environment)) == 4

    # When
    summary = reconcile_identity_overrides(environment)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == {
        orphaned_overrides["valid"]
    }
    assert summary == ReconciliationSummary(
        orphaned_count=3,
        deleted_count=3,
        skipped_count=0,
        reasons={
            "identity_deleted": 1,
            "identity_uuid_changed": 1,
            "override_removed": 1,
        },
    )
    assert log.events[-1] == {
        "level": "info",
        "event": "identity_override.reconciliation_finished",
        "environment__id": environment.id,
        "orphaned__count": 3,
        "deleted__count": 3,
        "skipped__count": 0,
        "reasons": {
            "identity_deleted": 1,
            "identity_uuid_changed": 1,
            "override_removed": 1,
        },
    }


def test_reconcile_identity_overrides__override_recreated__leaves_it_alone(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[str, str],
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    """
    A delete that loses its condition leaves the override in place, as it would
    were the override recreated between being read and being deleted.
    """
    # Given
    mocker.patch.object(
        DynamoEnvironmentV2Wrapper,
        "delete_identity_override_if_unchanged",
        return_value=False,
    )

    # When
    summary = reconcile_identity_overrides(environment)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == set(
        orphaned_overrides.values()
    )
    assert summary.deleted_count == 0
    assert summary.skipped_count == 3
    assert log.has("identity_override.delete_skipped", level="info")


def test_reconcile_identity_overrides__overrides_span_groups__deletes_all(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides_for_one_identity: dict[str, str],
    mocker: MockerFixture,
) -> None:
    """
    Overrides are keyed by feature then identity, so one identity's overrides
    can fall into different groups and be looked up more than once.
    """
    # Given
    mocker.patch(
        "edge_api.identities.orphaned_overrides.ORPHANED_OVERRIDE_GROUP_SIZE", 1
    )

    # When
    summary = reconcile_identity_overrides(environment)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == set()
    assert summary == ReconciliationSummary(
        orphaned_count=2,
        deleted_count=2,
        skipped_count=0,
        reasons={"override_removed": 2},
    )
