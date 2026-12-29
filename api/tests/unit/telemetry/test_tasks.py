from pytest_mock import MockerFixture

from telemetry.tasks import log_weekly_usage, push_usage


def test_push_usage__called__pushes_usage_snapshots(
    mocker: MockerFixture,
) -> None:
    # Given
    mock_push_usage_snapshots = mocker.patch("telemetry.tasks.push_usage_snapshots")

    # When
    push_usage()

    # Then
    mock_push_usage_snapshots.assert_called_once_with()


def test_log_weekly_usage__called__logs_paid_organisations_usage(
    mocker: MockerFixture,
) -> None:
    # Given
    mock_log_usage = mocker.patch("telemetry.tasks.log_paid_organisations_usage")

    # When
    log_weekly_usage()

    # Then
    mock_log_usage.assert_called_once_with()
