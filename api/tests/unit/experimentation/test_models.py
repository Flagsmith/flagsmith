from dataclasses import asdict
from datetime import date, datetime
from datetime import timezone as dt_timezone

import pytest
from django.db import IntegrityError
from django.db import connection as django_db_connection
from django.utils import timezone
from pytest_mock import MockerFixture

from experimentation.dataclasses import (
    ExposuresSummary,
    ExposuresTimeseries,
    ExposuresTimeseriesPoint,
    MetricResult,
    ResultsSummary,
)
from experimentation.models import (
    Experiment,
    ExperimentationUsageDaily,
    ExperimentExposures,
    ExperimentResults,
    WarehouseConnection,
    WarehouseConnectionStatus,
    WarehouseDeliveryStatus,
)
from experimentation.stats import VariantStats


def test_warehouse_connection__credentials_changed__removes_delivery_status(
    clickhouse_connection: WarehouseConnection,
) -> None:
    # Given a connection whose last delivery failed
    WarehouseDeliveryStatus.objects.create(
        connection=clickhouse_connection,
        status=WarehouseConnectionStatus.ERRORED,
        detail="Authentication failed",
        updated_at=timezone.now(),
    )

    # When
    clickhouse_connection.credentials = {"password": "rotated"}
    clickhouse_connection.save()

    # Then
    assert not WarehouseDeliveryStatus.objects.filter(
        connection=clickhouse_connection
    ).exists()


def test_warehouse_connection__renamed__keeps_delivery_status(
    clickhouse_connection: WarehouseConnection,
) -> None:
    # Given a connection whose last delivery failed
    WarehouseDeliveryStatus.objects.create(
        connection=clickhouse_connection,
        status=WarehouseConnectionStatus.ERRORED,
        detail="Authentication failed",
        updated_at=timezone.now(),
    )

    # When
    clickhouse_connection.name = "Renamed ClickHouse"
    clickhouse_connection.save()

    # Then
    assert WarehouseDeliveryStatus.objects.filter(
        connection=clickhouse_connection
    ).exists()


def _summary() -> ExposuresSummary:
    return ExposuresSummary(
        excluded_identities=1,
        timeseries=ExposuresTimeseries(
            granularity="hour",
            points=[
                ExposuresTimeseriesPoint(
                    bucket="2026-06-01T00:00:00+00:00",
                    new_identities={"control": 10},
                )
            ],
        ),
    )


def test_experiment_exposures__record_refresh__stores_payload_and_clears_error(
    experiment: Experiment,
) -> None:
    # Given a row whose last refresh failed
    exposures = ExperimentExposures.objects.create(
        experiment=experiment,
        last_error_at=timezone.now(),
    )
    as_of = timezone.now()

    # When
    exposures.record_refresh(_summary(), as_of)

    # Then the summary is stored as plain JSON and the error marker is cleared
    exposures.refresh_from_db()
    assert exposures.payload == {
        "excluded_identities": 1,
        "timeseries": {
            "granularity": "hour",
            "points": [
                {
                    "bucket": "2026-06-01T00:00:00+00:00",
                    "new_identities": {"control": 10},
                }
            ],
        },
    }
    assert exposures.as_of == as_of
    assert exposures.last_error_at is None


def test_experiment_exposures__record_failure__preserves_last_good_payload(
    experiment: Experiment,
) -> None:
    # Given a row holding a previously computed payload
    as_of = timezone.now()
    exposures = ExperimentExposures.objects.create(
        experiment=experiment,
        as_of=as_of,
        payload=asdict(_summary()),
    )

    # When
    exposures.record_failure()

    # Then only the error marker changes
    exposures.refresh_from_db()
    assert exposures.last_error_at is not None
    assert exposures.payload == asdict(_summary())
    assert exposures.as_of == as_of


def _results_summary() -> ResultsSummary:
    return ResultsSummary(
        srm_p_value=0.42,
        metrics=[
            MetricResult(
                metric_id=7,
                variants={
                    "control": VariantStats(n=1000, sum=100.0, sum_squares=100.0)
                },
                inference={},
                conversions_timeseries=None,
            )
        ],
        exposures_timeseries=ExposuresTimeseries(granularity="day", points=[]),
    )


def test_experiment_results__record_refresh__stores_payload_and_clears_error(
    experiment: Experiment,
) -> None:
    # Given a row whose last refresh failed
    results = ExperimentResults.objects.create(
        experiment=experiment,
        last_error_at=timezone.now(),
    )
    as_of = timezone.now()

    # When
    results.record_refresh(_results_summary(), as_of)

    # Then the summary is stored as plain JSON and the error marker is cleared
    results.refresh_from_db()
    assert results.payload == {
        "srm_p_value": 0.42,
        "metrics": [
            {
                "metric_id": 7,
                "variants": {
                    "control": {"n": 1000, "sum": 100.0, "sum_squares": 100.0}
                },
                "inference": {},
                "conversions_timeseries": None,
            }
        ],
        "exposures_timeseries": {"granularity": "day", "points": []},
    }
    assert results.as_of == as_of
    assert results.last_error_at is None


def test_experiment_results__record_failure__preserves_last_good_payload(
    experiment: Experiment,
) -> None:
    # Given a row holding a previously computed payload
    as_of = timezone.now()
    results = ExperimentResults.objects.create(
        experiment=experiment,
        as_of=as_of,
        payload=asdict(_results_summary()),
    )

    # When
    results.record_failure()

    # Then only the error marker changes
    results.refresh_from_db()
    assert results.last_error_at is not None
    assert results.payload == asdict(_results_summary())
    assert results.as_of == as_of


@pytest.mark.parametrize(
    "ended_at, as_of, expected",
    [
        pytest.param(None, None, False, id="running-uncomputed"),
        pytest.param(
            None,
            datetime(2026, 6, 8, tzinfo=dt_timezone.utc),
            False,
            id="running-computed",
        ),
        pytest.param(
            datetime(2026, 6, 8, tzinfo=dt_timezone.utc),
            datetime(2026, 6, 7, tzinfo=dt_timezone.utc),
            False,
            id="completed-stale",
        ),
        pytest.param(
            datetime(2026, 6, 8, tzinfo=dt_timezone.utc),
            datetime(2026, 6, 8, tzinfo=dt_timezone.utc),
            True,
            id="completed-at-end",
        ),
        pytest.param(
            datetime(2026, 6, 8, tzinfo=dt_timezone.utc),
            datetime(2026, 6, 9, tzinfo=dt_timezone.utc),
            True,
            id="completed-past-end",
        ),
    ],
)
def test_experiment_results__is_final__reflects_window_coverage(
    experiment: Experiment,
    ended_at: datetime | None,
    as_of: datetime | None,
    expected: bool,
) -> None:
    # Given an experiment with a given end and a row computed as of some time
    experiment.ended_at = ended_at

    # When / Then the row is final only once it covers the experiment's end
    results = ExperimentResults(experiment=experiment, as_of=as_of)
    assert results.is_final is expected


@pytest.mark.parametrize(
    "field, value",
    [
        pytest.param("status", "running", id="resume"),
        pytest.param("status", "paused", id="pause"),
        pytest.param("name", "Renamed experiment", id="rename"),
    ],
)
def test_experiment__wire_field_changed__rebuilds_environment_document(  # type: ignore[no-untyped-def]
    experiment: Experiment,
    mocker: MockerFixture,
    django_capture_on_commit_callbacks,
    field: str,
    value: str,
) -> None:
    # Given
    mock_task = mocker.patch("environments.tasks.rebuild_environment_document")
    setattr(experiment, field, value)

    # When
    with django_capture_on_commit_callbacks(execute=True):
        experiment.save()

    # Then
    mock_task.delay.assert_called_once_with(
        kwargs={"environment_id": experiment.environment_id},
    )


def test_experiment__unrelated_field_changed__no_rebuild(  # type: ignore[no-untyped-def]
    experiment: Experiment,
    mocker: MockerFixture,
    django_capture_on_commit_callbacks,
) -> None:
    # Given
    mock_task = mocker.patch("environments.tasks.rebuild_environment_document")
    experiment.hypothesis = "A different hypothesis"

    # When
    with django_capture_on_commit_callbacks(execute=True):
        experiment.save()

    # Then
    mock_task.delay.assert_not_called()


def test_warehouse_connection_credentials__saved__ciphertext_in_db_and_roundtrips(
    clickhouse_connection: WarehouseConnection,
) -> None:
    # Given

    # When
    with django_db_connection.cursor() as cursor:
        cursor.execute(
            "SELECT credentials FROM experimentation_warehouseconnection WHERE id = %s",
            [clickhouse_connection.id],
        )
        raw = cursor.fetchone()[0]

    # Then
    assert "hunter2" not in raw
    clickhouse_connection.refresh_from_db()
    assert clickhouse_connection.credentials == {"password": "hunter2"}


@pytest.mark.parametrize(
    "has_experiment", [False, True], ids=["environment", "experiment"]
)
def test_experimentation_usage_daily__day_already_recorded__raises_integrity_error(
    experiment: Experiment,
    has_experiment: bool,
) -> None:
    # Given a usage row for the day
    usage_row = {
        "day": date(2026, 6, 2),
        "organisation_id": experiment.environment.project.organisation_id,
        "environment": experiment.environment,
        "experiment": experiment if has_experiment else None,
        "mtu_day": 3,
        "mtu_month_to_date": 3,
    }
    ExperimentationUsageDaily.objects.create(**usage_row)

    # When / Then
    with pytest.raises(IntegrityError):
        ExperimentationUsageDaily.objects.create(**usage_row)
