from datetime import timedelta
from unittest.mock import MagicMock, Mock

import pytest
from django.utils import timezone
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from environments.models import Environment
from environments.onboarding.services import record_environment_first_evaluation
from projects.models import Project


@pytest.fixture(autouse=True)
def write_environment_documents(mocker: MockerFixture) -> Mock:
    return mocker.patch.object(Environment, "write_environment_documents")


@pytest.fixture()
def mock_openfeature_client(mocker: MockerFixture) -> MagicMock:
    mock_client: MagicMock = mocker.MagicMock()
    mocker.patch(
        "environments.onboarding.services.get_openfeature_client",
        return_value=mock_client,
    )
    return mock_client


def test_record_environment_first_evaluation__first_evaluation__tracks_conversion_event(
    environment: Environment,
    mock_openfeature_client: MagicMock,
) -> None:
    # Given
    organisation_id = environment.project.organisation_id

    # When
    record_environment_first_evaluation(environment, "flagsmith-python-sdk")

    # Then
    mock_openfeature_client.track.assert_called_once()
    call_args = mock_openfeature_client.track.call_args
    assert call_args.args == ("environment.first_evaluated",)
    assert (
        call_args.kwargs["evaluation_context"].targeting_key == f"org.{organisation_id}"
    )
    assert call_args.kwargs["tracking_event_details"].attributes == {
        "sdk_label": "flagsmith-python-sdk",
    }


def test_record_environment_first_evaluation__org_targeting_key_set__tracks_with_stored_key(
    environment: Environment,
    mock_openfeature_client: MagicMock,
) -> None:
    # Given
    organisation = environment.project.organisation
    organisation.targeting_key = "a" * 32
    organisation.save(update_fields=["targeting_key"])

    # When
    record_environment_first_evaluation(environment, "flagsmith-python-sdk")

    # Then
    call_args = mock_openfeature_client.track.call_args
    assert call_args.kwargs["evaluation_context"].targeting_key == "a" * 32


def test_record_environment_first_evaluation__already_evaluated__does_not_track(
    environment: Environment,
    mock_openfeature_client: MagicMock,
) -> None:
    # Given
    environment.first_evaluated_at = timezone.now()
    environment.save(update_fields=["first_evaluated_at"])

    # When
    record_environment_first_evaluation(environment, "flagsmith-python-sdk")

    # Then
    mock_openfeature_client.track.assert_not_called()


def test_record_environment_first_evaluation__old_environment__logs_environment_age(
    environment: Environment,
    log: StructuredLogCapture,
) -> None:
    # Given
    environment.created_date = timezone.now() - timedelta(days=30)
    environment.save(update_fields=["created_date"])

    # When
    record_environment_first_evaluation(environment, "flagsmith-python-sdk")

    # Then
    assert log.events == [
        {
            "level": "info",
            "event": "environment.first_evaluated",
            "environment__id": environment.id,
            "environment__age_days": 30,
            "project__id": environment.project_id,
            "organisation__id": environment.project.organisation_id,
            "sdk__label": "flagsmith-python-sdk",
            "is_first_in_organisation": True,
        }
    ]


@pytest.mark.parametrize("is_deleted", [False, True])
def test_record_environment_first_evaluation__organisation_already_evaluating__logs_not_first(
    environment: Environment,
    project: Project,
    log: StructuredLogCapture,
    is_deleted: bool,
) -> None:
    # Given
    Environment.objects.create(
        name="Already evaluated",
        project=project,
        first_evaluated_at=timezone.now(),
        deleted_at=timezone.now() if is_deleted else None,
    )

    # When
    record_environment_first_evaluation(environment, "flagsmith-python-sdk")

    # Then
    assert log.has(
        "environment.first_evaluated",
        level="info",
        environment__id=environment.id,
        is_first_in_organisation=False,
    )


def test_record_environment_first_evaluation__other_organisation_evaluating__logs_first(
    environment: Environment,
    organisation_two_project_one: Project,
    log: StructuredLogCapture,
) -> None:
    # Given
    Environment.objects.create(
        name="Another organisation",
        project=organisation_two_project_one,
        first_evaluated_at=timezone.now(),
    )

    # When
    record_environment_first_evaluation(environment, "flagsmith-python-sdk")

    # Then
    assert log.has(
        "environment.first_evaluated",
        level="info",
        environment__id=environment.id,
        is_first_in_organisation=True,
    )
