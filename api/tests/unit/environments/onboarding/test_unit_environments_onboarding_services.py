import threading
import time
from datetime import timedelta
from unittest.mock import MagicMock, Mock

import pytest
from django.db import connection, connections, transaction
from django.utils import timezone
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from environments.models import Environment, environment_cache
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


def test_record_environment_first_evaluation__recorded_since_loaded__logs_already_evaluated(
    environment: Environment,
    log: StructuredLogCapture,
) -> None:
    # Given
    stale_environment = Environment.objects.get(id=environment.id)
    record_environment_first_evaluation(environment, "flagsmith-python-sdk")
    environment_cache.set(environment.api_key, stale_environment)

    # When
    record_environment_first_evaluation(stale_environment, "flagsmith-js-sdk")

    # Then
    assert [event["event"] for event in log.events] == [
        "environment.first_evaluated",
        "environment.already_evaluated",
    ]
    environment.refresh_from_db()
    assert environment.first_evaluated_sdk_label == "flagsmith-python-sdk"
    assert environment_cache.get(environment.api_key) is None


@pytest.mark.django_db(transaction=True)
def test_record_environment_first_evaluation__concurrent_environments__logs_one_first(
    environment: Environment,
    project: Project,
    log: StructuredLogCapture,
) -> None:
    # Given
    other_environment = Environment.objects.create(name="Other", project=project)

    def evaluate_other_environment() -> None:
        try:
            record_environment_first_evaluation(
                other_environment, "flagsmith-python-sdk"
            )
        finally:
            connections.close_all()

    other_evaluation = threading.Thread(target=evaluate_other_environment)

    # When
    with transaction.atomic():
        record_environment_first_evaluation(environment, "flagsmith-python-sdk")
        other_evaluation.start()
        is_other_evaluation_waiting = _is_blocking_another_transaction()
    other_evaluation.join(timeout=10)

    # Then
    assert is_other_evaluation_waiting
    assert [
        (event["environment__id"], event["is_first_in_organisation"])
        for event in log.events
    ] == [(environment.id, True), (other_environment.id, False)]


def _is_blocking_another_transaction(timeout: float = 5) -> bool:
    deadline = time.monotonic() + timeout
    is_blocking = False
    with connection.cursor() as cursor:
        while not is_blocking and time.monotonic() < deadline:
            time.sleep(0.01)
            cursor.execute(
                "SELECT EXISTS (SELECT 1 FROM pg_locks"
                " WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid)))"
            )
            is_blocking = cursor.fetchone()[0]
    return is_blocking
