import pytest
from django.core.management import CommandError, call_command
from mypy_boto3_dynamodb.service_resource import Table
from pytest_mock import MockerFixture

from environments.dynamodb import DynamoEnvironmentV2Wrapper
from environments.models import Environment

COMMAND = "delete_orphaned_identity_overrides"


def test_delete_orphaned_identity_overrides__stale_overrides__deletes_and_reports(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[str, str],
    capsys: pytest.CaptureFixture[str],
) -> None:
    # Given / When
    call_command(COMMAND, environment_id=environment.id)

    # Then
    assert len(flagsmith_environments_v2_table.scan()["Items"]) == 1
    assert "orphaned: 3 deleted: 3 skipped: 0" in capsys.readouterr().out


def test_delete_orphaned_identity_overrides__dry_run__deletes_nothing(
    flagsmith_environments_v2_table: Table,
    environment: Environment,
    orphaned_overrides: dict[str, str],
    capsys: pytest.CaptureFixture[str],
) -> None:
    # Given / When
    call_command(COMMAND, environment_id=environment.id, dry_run=True)

    # Then
    assert len(flagsmith_environments_v2_table.scan()["Items"]) == 4
    reported = capsys.readouterr().out
    assert "identity_deleted" in reported
    assert "identity_uuid_changed" in reported
    assert "override_removed" in reported
    assert orphaned_overrides["valid"] not in reported
    assert "orphaned: 3" in reported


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
