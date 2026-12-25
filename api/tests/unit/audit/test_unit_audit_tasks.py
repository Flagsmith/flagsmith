from collections.abc import Callable
from datetime import timedelta
from unittest.mock import MagicMock

import openfeature.api as openfeature_api
import pytest
from django.utils import timezone
from flagsmith.models import Flag
from freezegun import freeze_time
from freezegun.api import FrozenDateTimeFactory
from openfeature_flagsmith.provider import FlagsmithProvider
from pytest import LogCaptureFixture
from pytest_django import DjangoAssertNumQueries
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from task_processor.decorators import TaskHandler

from audit.constants import (
    FEATURE_STATE_UPDATED_BY_CHANGE_REQUEST_MESSAGE,
    FEATURE_STATE_WENT_LIVE_MESSAGE,
)
from audit.dataclasses import OrganisationBackfillPacing
from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from audit.tasks import (
    backfill_audit_log_organisations,
    create_audit_log_from_historical_record,
    create_feature_state_updated_by_change_request_audit_log,
    create_feature_state_went_live_audit_log,
    create_segment_priorities_changed_audit_log,
    get_organisation_backfill_pacing,
)
from environments.models import Environment
from features.models import Feature, FeatureSegment, FeatureState
from features.versioning.tasks import enable_v2_versioning
from features.workflows.core.models import ChangeRequest
from integrations.flagsmith.client import DEFAULT_OPENFEATURE_DOMAIN
from organisations.models import Organisation, OrganisationWebhook
from projects.models import Project
from segments.models import Segment
from tests.types import EnableFeaturesFixture
from users.models import FFAdminUser


def test_create_audit_log_from_historical_record__no_user_or_api_key__does_not_create_audit_log(  # type: ignore[no-untyped-def]
    mocker,
    monkeypatch,
):
    # Given
    instance = mocker.MagicMock()
    instance.get_audit_log_author.return_value = None
    history_instance = mocker.MagicMock(
        history_id=1, instance=instance, master_api_key=None
    )

    mocked_historical_record_model_class = mocker.MagicMock(
        name="DummyHistoricalRecordModelClass"
    )
    mocked_historical_record_model_class.objects.get.return_value = history_instance

    mocked_user_model_class = mocker.MagicMock()
    mocker.patch("audit.tasks.get_user_model", return_value=mocked_user_model_class)
    mocked_user_model_class.objects.filter.return_value.first.return_value = None

    mocked_audit_log_model_class = mocker.patch("audit.tasks.AuditLog")
    mocked_audit_log_model_class.get_history_record_model_class.return_value = (
        mocked_historical_record_model_class
    )

    history_record_class_path = (
        f"app.models.{mocked_historical_record_model_class.name}"
    )

    # When
    create_audit_log_from_historical_record(
        history_instance.history_id, 1, history_record_class_path
    )

    # Then
    mocked_audit_log_model_class.objects.create.assert_not_called()


def test_create_audit_log_from_historical_record__no_log_message__does_not_create_audit_log(  # type: ignore[no-untyped-def]
    mocker,
    monkeypatch,
):
    # Given
    mock_environment = mocker.MagicMock()

    instance = mocker.MagicMock()
    instance.get_audit_log_author.return_value = None
    instance.get_create_log_message.return_value = None
    instance.get_environment_and_project.return_value = (mock_environment, None)
    history_instance = mocker.MagicMock(
        history_id=1, instance=instance, master_api_key=None, history_type="+"
    )

    history_user = mocker.MagicMock()
    history_user.id = 1

    mocked_historical_record_model_class = mocker.MagicMock(
        name="DummyHistoricalRecordModelClass"
    )
    mocked_historical_record_model_class.objects.get.return_value = history_instance

    mocked_user_model_class = mocker.MagicMock()
    mocker.patch("audit.tasks.get_user_model", return_value=mocked_user_model_class)
    mocked_user_model_class.objects.filter.return_value.first.return_value = (
        history_user
    )

    mocked_audit_log_model_class = mocker.patch("audit.tasks.AuditLog")
    mocked_audit_log_model_class.get_history_record_model_class.return_value = (
        mocked_historical_record_model_class
    )

    history_record_class_path = (
        f"app.models.{mocked_historical_record_model_class.name}"
    )

    # When
    create_audit_log_from_historical_record(
        history_instance.history_id, history_user.id, history_record_class_path
    )

    # Then
    mocked_audit_log_model_class.objects.create.assert_not_called()


def test_create_audit_log_from_historical_record__skip_audit_log_true__does_not_create_audit_log(  # type: ignore[no-untyped-def]
    mocker,
    monkeypatch,
):
    # Given
    instance = mocker.MagicMock()
    instance.get_skip_create_audit_log.return_value = True
    history_instance = mocker.MagicMock(
        history_id=1, instance=instance, master_api_key=None, history_type="+"
    )

    history_user = mocker.MagicMock()
    history_user.id = 1

    mocked_historical_record_model_class = mocker.MagicMock(
        name="DummyHistoricalRecordModelClass"
    )
    mocked_historical_record_model_class.objects.get.return_value = history_instance

    mocked_user_model_class = mocker.MagicMock()
    mocker.patch("audit.tasks.get_user_model", return_value=mocked_user_model_class)
    mocked_user_model_class.objects.filter.return_value.first.return_value = (
        history_user
    )

    mocked_audit_log_model_class = mocker.patch("audit.tasks.AuditLog")
    mocked_audit_log_model_class.get_history_record_model_class.return_value = (
        mocked_historical_record_model_class
    )

    history_record_class_path = (
        f"app.models.{mocked_historical_record_model_class.name}"
    )

    # When
    create_audit_log_from_historical_record(
        history_instance.history_id, history_user.id, history_record_class_path
    )

    # Then
    mocked_audit_log_model_class.objects.create.assert_not_called()


def test_create_audit_log_from_historical_record__valid_record__creates_audit_log_with_correct_fields(  # type: ignore[no-untyped-def]
    mocker,
    monkeypatch,
):
    # Given
    log_message = "a log message"
    related_object_id = 1
    related_object_type = RelatedObjectType.ENVIRONMENT

    mock_environment = mocker.MagicMock(spec=Environment)

    instance = mocker.MagicMock()
    instance.get_skip_create_audit_log.return_value = False
    instance.get_audit_log_author.return_value = None
    instance.get_create_log_message.return_value = log_message
    instance.get_environment_and_project.return_value = mock_environment, None
    instance.get_audit_log_related_object_id.return_value = related_object_id
    instance.get_audit_log_related_object_type.return_value = related_object_type
    instance.get_extra_audit_log_kwargs.return_value = {}
    history_instance = mocker.MagicMock(
        history_id=1,
        instance=instance,
        master_api_key=None,
        history_type="+",
        history_date=timezone.now(),
    )

    history_user = mocker.MagicMock()
    history_user.id = 1

    mocked_historical_record_model_class = mocker.MagicMock(
        name="DummyHistoricalRecordModelClass"
    )
    mocked_historical_record_model_class.objects.get.return_value = history_instance

    mocked_user_model_class = mocker.MagicMock()
    mocker.patch("audit.tasks.get_user_model", return_value=mocked_user_model_class)
    mocked_user_model_class.objects.filter.return_value.first.return_value = (
        history_user
    )

    mocked_audit_log_model_class = mocker.patch("audit.tasks.AuditLog")
    mocked_audit_log_model_class.get_history_record_model_class.return_value = (
        mocked_historical_record_model_class
    )

    history_record_class_path = (
        f"app.models.{mocked_historical_record_model_class.name}"
    )

    # When
    create_audit_log_from_historical_record(
        history_instance.history_id, history_user.id, history_record_class_path
    )

    # Then
    mocked_audit_log_model_class.objects.create.assert_called_once_with(
        history_record_id=history_instance.history_id,
        history_record_class_path=history_record_class_path,
        environment=mock_environment,
        project=None,
        author=history_user,
        related_object_id=related_object_id,
        related_object_type=related_object_type.name,
        log=log_message,
        master_api_key=None,
        created_date=history_instance.history_date,
    )


def test_create_audit_log_from_historical_record__cascade_deleted_feature_segment__does_nothing(
    admin_user: FFAdminUser,
    feature: Feature,
    segment: Segment,
    environment: Environment,
    mocker: MockerFixture,
) -> None:
    """https://github.com/Flagsmith/flagsmith/issues/6792"""
    # Given
    feature_segment = FeatureSegment.objects.create(
        environment=environment,
        feature=feature,
        segment=segment,
    )
    feature_state = FeatureState.objects.create(
        environment=environment,
        feature=feature,
        feature_segment=feature_segment,
    )
    feature_state.enabled = not feature_state.enabled
    feature_state.save()  # creates a "~" historical record
    history_instance = feature_state.history.filter(history_type="~").first()
    assert history_instance is not None
    feature_segment.delete()  # cascade-deletes the FeatureState
    get_update_log_message = mocker.spy(FeatureState, "get_update_log_message")

    # When
    create_audit_log_from_historical_record(
        history_instance.history_id,
        admin_user.id,
        feature_state.history_record_class_path,
    )

    # Then
    assert get_update_log_message.call_count == 1
    assert get_update_log_message.spy_return is None


def test_create_audit_log_from_historical_record__segment_override_deleted_before_create_task__does_nothing(
    admin_user: FFAdminUser,
    feature: Feature,
    segment: Segment,
    environment: Environment,
    mocker: MockerFixture,
) -> None:
    # Given
    feature_segment = FeatureSegment.objects.create(
        environment=environment,
        feature=feature,
        segment=segment,
    )
    feature_state = FeatureState.objects.create(
        environment=environment,
        feature=feature,
        feature_segment=feature_segment,
        enabled=True,  # differs from the environment default, so a message is due
    )
    history_instance = feature_state.history.filter(history_type="+").first()
    assert history_instance is not None
    feature_segment.delete()  # cascade-deletes the FeatureState before the task runs
    get_create_log_message = mocker.spy(FeatureState, "get_create_log_message")
    audit_log_count = AuditLog.objects.count()

    # When
    create_audit_log_from_historical_record(
        history_instance.history_id,
        admin_user.id,
        feature_state.history_record_class_path,
    )

    # Then
    assert get_create_log_message.call_count == 1
    assert get_create_log_message.spy_return is None
    assert AuditLog.objects.count() == audit_log_count


def test_create_segment_priorities_changed_audit_log__priorities_changed__creates_audit_log(
    admin_user: FFAdminUser,
    feature_segment: FeatureSegment,
    feature: Feature,
    environment: Environment,
) -> None:
    # Given
    another_segment = Segment.objects.create(
        project=environment.project, name="Another Segment"
    )
    another_feature_segment = FeatureSegment.objects.create(
        feature=feature, environment=environment, segment=another_segment
    )

    now = timezone.now()

    # When
    create_segment_priorities_changed_audit_log(
        previous_id_priority_pairs=[
            (feature_segment.id, 0),
            (another_feature_segment.id, 1),
        ],
        feature_segment_ids=[feature_segment.id, another_feature_segment.id],
        user_id=admin_user.id,
        changed_at=now.isoformat(),
    )

    # Then
    assert AuditLog.objects.filter(
        environment=environment,
        log=f"Segment overrides re-ordered for feature '{feature.name}'.",
        created_date=now,
    ).exists()


def test_create_segment_priorities_changed_audit_log__versioned_feature_segments__does_not_create_audit_log(
    admin_user: FFAdminUser,
    feature_segment: FeatureSegment,
    feature: Feature,
    segment_featurestate: FeatureState,
    environment: Environment,
) -> None:
    # Given
    another_segment = Segment.objects.create(
        project=environment.project, name="Another Segment"
    )
    another_feature_segment = FeatureSegment.objects.create(
        feature=feature,
        environment=environment,
        segment=another_segment,
    )
    FeatureState.objects.create(
        feature=feature,
        environment=environment,
        feature_segment=another_feature_segment,
    )

    now = timezone.now()

    enable_v2_versioning(environment.id)

    feature_segment.refresh_from_db()
    another_feature_segment.refresh_from_db()
    assert feature_segment.environment_feature_version_id is not None
    assert another_feature_segment.environment_feature_version_id is not None

    # When
    create_segment_priorities_changed_audit_log(
        previous_id_priority_pairs=[
            (feature_segment.id, 0),
            (another_feature_segment.id, 1),
        ],
        feature_segment_ids=[feature_segment.id, another_feature_segment.id],
        user_id=admin_user.id,
        changed_at=now.isoformat(),
    )

    # Then
    assert not AuditLog.objects.filter(
        environment=environment,
        log=f"Segment overrides re-ordered for feature '{feature.name}'.",
        created_date=now,
    ).exists()


def test_create_feature_state_went_live_audit_log__valid_feature_state__creates_audit_log(
    change_request_feature_state: FeatureState,
) -> None:
    # Given
    message = FEATURE_STATE_WENT_LIVE_MESSAGE % (
        change_request_feature_state.feature.name,
        change_request_feature_state.change_request.title,  # type: ignore[union-attr]
    )
    feature_state_id = change_request_feature_state.id

    # When
    create_feature_state_went_live_audit_log(feature_state_id)

    # Then
    assert (
        AuditLog.objects.filter(
            related_object_id=feature_state_id,
            is_system_event=True,
            log=message,
            created_date=change_request_feature_state.live_from,
        ).count()
        == 1
    )


def test_create_feature_state_went_live_audit_log__rescheduled_feature_update__waits_for_postponed_time(
    caplog: LogCaptureFixture,
    change_request_feature_state: FeatureState,
    mocker: MockerFixture,
) -> None:
    # Given
    future = timezone.now() + timedelta(minutes=1)
    change_request_feature_state.live_from = future
    change_request_feature_state.save()
    delay_task = mocker.patch.object(TaskHandler, "delay")

    # When
    create_feature_state_went_live_audit_log(change_request_feature_state.id)

    # Then
    delay_task.assert_called_once_with(
        delay_until=future,
        args=(change_request_feature_state.id,),
    )
    assert not AuditLog.objects.filter(
        related_object_id=change_request_feature_state.id,
        log__contains="went live",
    ).exists()
    assert (
        "INFO",
        "FeatureState is not due to go live. Likely the change request was rescheduled to a later date.",
    ) in ((record.levelname, record.message) for record in caplog.records)


@pytest.mark.parametrize(
    "scheduled_to, rescheduled_to, "
    "expected_audit_log_early_count, expected_audit_log_late_count, "
    "expected_log_early, expected_log_late",
    [
        # Rescheduled to later
        (timedelta(days=1), timedelta(days=2), 0, 1, True, False),
        # Rescheduled to earlier
        (timedelta(days=2), timedelta(days=1), 1, 0, False, True),
    ],
)
def test_create_feature_state_went_live_audit_log__rescheduled_feature_update__creates_audit_log_at_rescheduled_time(
    caplog: LogCaptureFixture,
    change_request_feature_state: FeatureState,
    change_request: ChangeRequest,
    expected_audit_log_early_count: int,
    expected_audit_log_late_count: int,
    expected_log_early: bool,
    expected_log_late: bool,
    mocker: MockerFixture,
    rescheduled_to: timedelta,
    scheduled_to: timedelta,
) -> None:
    # Given
    now = timezone.now()
    scheduled_time = now + scheduled_to
    rescheduled_time = now + rescheduled_to
    earlier_schedule = min(scheduled_time, rescheduled_time)
    later_schedule = max(scheduled_time, rescheduled_time)

    # Given - the change request is scheduled to go live at `scheduled_time`
    change_request_feature_state.live_from = scheduled_time
    change_request_feature_state.save()
    change_request.committed_at = timezone.now()
    change_request.save()

    # But the change request was rescheduled to go live at `rescheduled_time`
    change_request_feature_state.live_from = rescheduled_time
    change_request_feature_state.save()
    change_request.committed_at = timezone.now()
    change_request.save()

    with freeze_time(earlier_schedule):
        # When
        create_feature_state_went_live_audit_log(change_request_feature_state.id)

        # Then
        assert (
            AuditLog.objects.filter(
                created_date=change_request_feature_state.live_from,
                related_object_id=change_request_feature_state.id,
                log__contains="went live",
            ).count()
            == expected_audit_log_early_count
        )
        assert expected_log_early == (
            (
                "INFO",
                "FeatureState is not due to go live. Likely the change request was rescheduled to a later date.",
            )
            in ((record.levelname, record.message) for record in caplog.records)
        )

    with freeze_time(later_schedule):
        # When
        create_feature_state_went_live_audit_log(change_request_feature_state.id)

        # Then
        assert (
            AuditLog.objects.filter(
                created_date=later_schedule,
                related_object_id=change_request_feature_state.id,
                log__contains="went live",
            ).count()
            == expected_audit_log_late_count
        )
    # Finally, there should be only one audit log for the change request going live
    assert (
        AuditLog.objects.filter(
            created_date=change_request_feature_state.live_from,
            related_object_id=change_request_feature_state.id,
            log__contains="went live",
        ).count()
        == 1
    )


def test_create_feature_state_went_live_audit_log__rescheduled_feature_update__schedules_call_to_feature_update_time(
    caplog: LogCaptureFixture,
    change_request: ChangeRequest,
    change_request_feature_state: FeatureState,
    mocker: MockerFixture,
) -> None:
    # Given
    now = timezone.now()
    near_future = now + timedelta(days=1)
    far_future = near_future + timedelta(days=1)
    create_audit_log = mocker.patch(
        "features.workflows.core.models.create_feature_state_went_live_audit_log",
    )

    with freeze_time(now):
        # When
        change_request_feature_state.live_from = far_future
        change_request_feature_state.save()
        change_request.committed_at = now
        change_request.save()

        # Then
        create_audit_log.delay.assert_called_once_with(
            args=(change_request_feature_state.id,),
            delay_until=far_future,
        )

    # Reset
    change_request = ChangeRequest.objects.get(pk=change_request.pk)
    create_audit_log.reset_mock()

    with freeze_time(now + timedelta(hours=1)):  # A little later
        # When
        change_request_feature_state.live_from = near_future
        change_request_feature_state.save()
        change_request.committed_at = now
        change_request.save()

        # Then
        create_audit_log.delay.assert_called_once_with(
            args=(change_request_feature_state.id,),
            delay_until=near_future,
        )


def test_create_feature_state_updated_by_change_request_audit_log__valid_feature_state__creates_audit_log(
    change_request_feature_state: FeatureState,
) -> None:
    # Given
    message = FEATURE_STATE_UPDATED_BY_CHANGE_REQUEST_MESSAGE % (
        change_request_feature_state.feature.name,
        change_request_feature_state.change_request.title,  # type: ignore[union-attr]
    )
    feature_state_id = change_request_feature_state.id

    # When
    create_feature_state_updated_by_change_request_audit_log(feature_state_id)

    # Then
    assert (
        AuditLog.objects.filter(
            related_object_id=feature_state_id,
            is_system_event=True,
            log=message,
            created_date=change_request_feature_state.live_from,
        ).count()
        == 1
    )


def test_create_feature_state_went_live_audit_log__feature_state_deleted__does_not_create_audit_log(  # type: ignore[no-untyped-def]
    change_request_feature_state,
):
    # Given
    change_request_feature_state.delete()
    feature_state_id = change_request_feature_state.id

    # When
    create_feature_state_went_live_audit_log(feature_state_id)

    # Then
    assert (
        AuditLog.objects.filter(
            related_object_id=feature_state_id, is_system_event=True
        ).count()
        == 0
    )


def test_create_feature_state_went_live_audit_log__feature_state_deleted_with_message__does_not_create_audit_log(  # type: ignore[no-untyped-def]
    change_request_feature_state,
):
    # Given
    message = FEATURE_STATE_WENT_LIVE_MESSAGE % (
        change_request_feature_state.feature.name,
        change_request_feature_state.change_request.title,
    )
    change_request_feature_state.delete()
    feature_state_id = change_request_feature_state.id

    # When
    create_feature_state_went_live_audit_log(feature_state_id)

    # Then
    assert (
        AuditLog.objects.filter(
            related_object_id=feature_state_id, is_system_event=True, log=message
        ).count()
        == 0
    )


@pytest.fixture()
def sleep_mock(freezer: FrozenDateTimeFactory, mocker: MockerFixture) -> MagicMock:
    mock: MagicMock = mocker.patch("audit.tasks.time.sleep", side_effect=freezer.tick)
    return mock


@pytest.fixture()
def set_backfill_flag(mocker: MockerFixture) -> Callable[..., None]:
    def _set_backfill_flag(
        value: str | int | None = None, enabled: bool = True
    ) -> None:
        client = mocker.Mock()
        client.get_environment_flags.return_value.get_flag.return_value = Flag(
            enabled=enabled,
            value=value,
            feature_name="audit_log_organisation_backfill",
            feature_id=1,
        )
        openfeature_api.set_provider(
            FlagsmithProvider(client=client), domain=DEFAULT_OPENFEATURE_DOMAIN
        )

    return _set_backfill_flag


@pytest.fixture()
def unfilled_audit_logs(project: Project) -> list[AuditLog]:
    audit_logs = [AuditLog.objects.create(project=project) for _ in range(5)]
    AuditLog.objects.update(organisation=None)
    return audit_logs


def _get_organisation_ids(audit_logs: list[AuditLog]) -> list[int | None]:
    organisation_ids = dict(AuditLog.objects.values_list("id", "organisation_id"))
    return [organisation_ids[audit_log.id] for audit_log in audit_logs]


def test_backfill_audit_log_organisations__flag_off__does_not_query(
    django_assert_num_queries: DjangoAssertNumQueries,
    log: StructuredLogCapture,
    set_backfill_flag: Callable[..., None],
    unfilled_audit_logs: list[AuditLog],
) -> None:
    # Given
    set_backfill_flag(enabled=False)

    # When
    with django_assert_num_queries(0):
        backfill_audit_log_organisations()

    # Then
    assert _get_organisation_ids(unfilled_audit_logs) == [None] * 5
    assert log.events == []


def test_backfill_audit_log_organisations__max_run_time_reached__next_run_resumes(
    django_assert_num_queries: DjangoAssertNumQueries,
    log: StructuredLogCapture,
    organisation: Organisation,
    set_backfill_flag: Callable[..., None],
    sleep_mock: MagicMock,
    unfilled_audit_logs: list[AuditLog],
) -> None:
    # Given
    set_backfill_flag('{"batch_size": 2, "max_run_seconds": 2}')

    # When
    with django_assert_num_queries(4):  # A select and an update per batch
        backfill_audit_log_organisations()

    # Then
    assert _get_organisation_ids(unfilled_audit_logs) == [None] + [organisation.id] * 4
    sleep_mock.assert_called_once_with(1)

    # When
    backfill_audit_log_organisations()

    # Then
    assert _get_organisation_ids(unfilled_audit_logs) == [organisation.id] * 5
    assert log.events == [
        {
            "level": "info",
            "event": "organisation_backfill.progressed",
            "audit_logs__count": filled_count,
            "oldest_audit_log__id": oldest.id,
            "oldest_audit_log__created_date": oldest.created_date.isoformat(),
        }
        for filled_count, oldest in [
            (4, unfilled_audit_logs[1]),
            (1, unfilled_audit_logs[0]),
        ]
    ]


def test_backfill_audit_log_organisations__flag_switched_off_mid_run__stops_before_next_batch(
    organisation: Organisation,
    set_backfill_flag: Callable[..., None],
    sleep_mock: MagicMock,
    unfilled_audit_logs: list[AuditLog],
) -> None:
    # Given
    set_backfill_flag('{"batch_size": 2}')
    sleep_mock.side_effect = lambda _: set_backfill_flag(enabled=False)

    # When
    backfill_audit_log_organisations()

    # Then
    assert (
        _get_organisation_ids(unfilled_audit_logs) == [None] * 3 + [organisation.id] * 2
    )


def test_backfill_audit_log_organisations__pacing_changed_mid_run__applies_to_next_batch(
    freezer: FrozenDateTimeFactory,
    organisation: Organisation,
    set_backfill_flag: Callable[..., None],
    sleep_mock: MagicMock,
    unfilled_audit_logs: list[AuditLog],
) -> None:
    # Given
    set_backfill_flag('{"batch_size": 1, "pause_seconds": 3}')

    def change_pacing(seconds: float) -> None:
        freezer.tick(seconds)
        set_backfill_flag('{"batch_size": 3, "pause_seconds": 2, "max_run_seconds": 5}')

    sleep_mock.side_effect = change_pacing

    # When
    backfill_audit_log_organisations()

    # Then
    assert _get_organisation_ids(unfilled_audit_logs) == [None] + [organisation.id] * 4
    sleep_mock.assert_called_once_with(3)


def test_backfill_audit_log_organisations__soft_deleted_project__sends_no_webhooks_or_signals(
    enable_features: EnableFeaturesFixture,
    mocker: MockerFixture,
    organisation: Organisation,
    project: Project,
    sleep_mock: MagicMock,
    unfilled_audit_logs: list[AuditLog],
) -> None:
    # Given
    enable_features("audit_log_organisation_backfill")
    project.delete()
    OrganisationWebhook.objects.create(
        organisation=organisation, url="http://example.com/webhook", enabled=True
    )
    post_save_mock = mocker.patch("django.db.models.signals.post_save.send")
    call_webhooks_mock = mocker.patch("audit.signals.call_organisation_webhooks")

    # When
    backfill_audit_log_organisations()

    # Then
    assert _get_organisation_ids(unfilled_audit_logs) == [organisation.id] * 5
    post_save_mock.assert_not_called()
    call_webhooks_mock.delay.assert_not_called()


def test_backfill_audit_log_organisations__nothing_to_fill__leaves_logs_untouched(
    enable_features: EnableFeaturesFixture,
    log: StructuredLogCapture,
    organisation: Organisation,
    organisation_two: Organisation,
    project: Project,
) -> None:
    # Given
    enable_features("audit_log_organisation_backfill")
    audit_logs = [
        AuditLog.objects.create(organisation=organisation),
        AuditLog.objects.create(organisation=organisation_two, project=project),
        AuditLog.objects.create(),
    ]

    # When
    backfill_audit_log_organisations()

    # Then
    assert _get_organisation_ids(audit_logs) == [
        organisation.id,
        organisation_two.id,
        None,
    ]
    assert log.events == []


@pytest.mark.parametrize(
    "flag_value, expected_pacing",
    [
        (None, (500, 1, 60)),
        ("", (500, 1, 60)),
        (5, (500, 1, 60)),
        ("not json", (500, 1, 60)),
        ("[" * 20_000, (500, 1, 60)),
        ("[100]", (500, 1, 60)),
        (
            '{"batch_size": 0, "pause_seconds": -1, "max_run_seconds": 0}',
            (500, 1, 60),
        ),
        (
            '{"batch_size": "9", "pause_seconds": false, "max_run_seconds": null}',
            (500, 1, 60),
        ),
        (
            '{"batch_size": 1e999, "pause_seconds": NaN, "max_run_seconds": NaN}',
            (500, 1, 60),
        ),
        ('{"batch_size": 100, "pause_seconds": "none"}', (100, 1, 60)),
        (
            '{"batch_size": 9.9, "pause_seconds": 0, "max_run_seconds": 0.5}',
            (9, 0, 0.5),
        ),
        (
            f'{{"batch_size": 5001, "pause_seconds": {10**400}, "max_run_seconds": 301}}',
            (5000, 300, 300),
        ),
    ],
    ids=[
        "none",
        "empty",
        "integer",
        "invalid-json",
        "nested-too-deeply",
        "non-object",
        "too-low",
        "wrong-types",
        "non-finite",
        "one-invalid-key",
        "lowest-values",
        "capped",
    ],
)
def test_get_organisation_backfill_pacing__flag_value__returns_safe_pacing(
    expected_pacing: tuple[int, float, float],
    flag_value: str | int | None,
    set_backfill_flag: Callable[..., None],
) -> None:
    # Given
    set_backfill_flag(flag_value)

    # When
    pacing = get_organisation_backfill_pacing()

    # Then
    assert pacing == OrganisationBackfillPacing(*expected_pacing)
