import uuid

from mypy_boto3_dynamodb.service_resource import Table
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from edge_api.identities.orphaned_overrides import (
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
from features.models import Feature
from projects.models import Project
from tests.types import (
    EnableFeaturesFixture,
    OrphanedOverrideCase,
    PutIdentityFixture,
    PutIdentityOverrideFixture,
)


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
    # Given / When
    # Then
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
    environment: Environment,
) -> None:
    # Given / When
    # Then
    assert is_reconciliation_enabled(environment) is False


def test_is_reconciliation_enabled__flag_on__returns_true(
    environment: Environment,
    enable_features: EnableFeaturesFixture,
) -> None:
    # Given
    enable_features("identity_override_reconciliation")

    # When / Then
    assert is_reconciliation_enabled(environment) is True


def test_is_reconciliation_enabled__any_flag_state__offers_environment_key_trait(
    environment: Environment,
    mocker: MockerFixture,
) -> None:
    """
    A sweep deletes data, so it must be possible to turn on for one environment
    before a whole organisation.
    """
    # Given
    client_mock = mocker.patch(
        "edge_api.identities.orphaned_overrides.get_openfeature_client"
    ).return_value
    organisation = environment.project.organisation

    # When
    is_reconciliation_enabled(environment)

    # Then
    evaluation_context = client_mock.get_boolean_value.call_args.kwargs[
        "evaluation_context"
    ]
    assert evaluation_context.targeting_key == f"org.{organisation.id}"
    assert evaluation_context.attributes == {
        "organisation.id": organisation.id,
        "organisation.name": organisation.name,
        "subscription.plan": organisation.subscription.plan,
        "environment.key": environment.api_key,
    }


def test_iter_environments_to_reconcile__flag_off__yields_nothing(
    dynamo_enabled_project_environment_one: Environment,
) -> None:
    # Given / When
    # Then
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
    enable_features("identity_override_reconciliation")
    Environment.objects.create(name="Core env", project=project_b)

    # When / Then
    assert list(iter_environments_to_reconcile()) == [
        dynamo_enabled_project_environment_one
    ]


def test_reconcile_identity_overrides__stale_overrides__deletes_only_stale(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[OrphanedOverrideCase, str],
    log: StructuredLogCapture,
) -> None:
    # Given
    assert len(_get_document_keys(flagsmith_environments_v2_table, environment)) == 4

    # When
    reconcile_identity_overrides(environment)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == {
        orphaned_overrides["valid"]
    }
    assert log.events[-1] == {
        "level": "info",
        "event": "identity_override.reconciliation_finished",
        "environment__id": environment.id,
        "orphaned__count": 3,
        "deleted__count": 3,
        "skipped__count": 0,
    }


def test_reconcile_identity_overrides__override_recreated__leaves_it_alone(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[OrphanedOverrideCase, str],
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
    reconcile_identity_overrides(environment)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == set(
        orphaned_overrides.values()
    )
    assert log.has("identity_override.delete_skipped", level="info")
    assert log.events[-1]["deleted__count"] == 0
    assert log.events[-1]["skipped__count"] == 3


def test_reconcile_identity_overrides__overrides_span_groups__deletes_all(
    flagsmith_environments_v2_table: Table,
    dynamo_enabled_project: Project,
    environment: Environment,
    feature: Feature,
    put_identity_override: PutIdentityOverrideFixture,
    put_identity: PutIdentityFixture,
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    """
    Overrides are keyed by feature then identity, so one identity's overrides
    can fall into different groups and be looked up more than once.
    """
    # Given
    other_feature = Feature.objects.create(
        name="other_feature", project=dynamo_enabled_project
    )
    identity_uuid = str(uuid.uuid4())
    for override_feature in (feature, other_feature):
        put_identity_override(
            feature=override_feature,
            identifier="spans-groups",
            identity_uuid=identity_uuid,
        )
    put_identity(feature=None, identifier="spans-groups", identity_uuid=identity_uuid)
    mocker.patch(
        "edge_api.identities.orphaned_overrides.ORPHANED_OVERRIDE_GROUP_SIZE", 1
    )

    # When
    reconcile_identity_overrides(environment)

    # Then
    assert _get_document_keys(flagsmith_environments_v2_table, environment) == set()
    assert log.events[-1] == {
        "level": "info",
        "event": "identity_override.reconciliation_finished",
        "environment__id": environment.id,
        "orphaned__count": 2,
        "deleted__count": 2,
        "skipped__count": 0,
    }
