from collections.abc import Callable
from datetime import date, datetime, timezone

import pytest
from pytest_mock import MockerFixture
from rest_framework.exceptions import ValidationError

from experimentation.dataclasses import DailyExposedIdentifiers
from experimentation.models import WarehouseConnection, WarehouseType
from experimentation.warehouses import flagsmith
from experimentation.warehouses.exceptions import UnsupportedWarehouseOperation
from experimentation.warehouses.flagsmith import FlagsmithWarehouse

WINDOW_START = datetime(2026, 1, 1, tzinfo=timezone.utc)
WINDOW_END = datetime(2026, 1, 8, tzinfo=timezone.utc)

DAILY_EXPOSED_IDENTIFIERS_SQL = """
SELECT
    environment_key,
    day,
    identifiers,
    sum(new_identifiers) OVER (PARTITION BY environment_key ORDER BY day) AS identifiers_to_date
FROM (
    SELECT
        environment_key,
        day,
        count() AS identifiers,
        countIf(day = first_day) AS new_identifiers
    FROM (
        SELECT
            environment_key,
            identifier,
            groupUniqArray(toDate(timestamp, 'UTC')) AS days,
            arrayMin(days) AS first_day
        FROM events
        WHERE event = %(exposure_event)s
            AND timestamp >= %(window_start)s
            AND timestamp < %(window_end)s{filters}
        GROUP BY environment_key, identifier
    )
    ARRAY JOIN days AS day
    GROUP BY environment_key, day
)
ORDER BY environment_key, day
"""


def test_validate_config__empty__accepts() -> None:
    # Given
    warehouse = FlagsmithWarehouse()

    # When / Then
    warehouse.validate_config({})


def test_validate_config__any_setting__raises_validation_error() -> None:
    # Given
    warehouse = FlagsmithWarehouse()

    # When / Then
    with pytest.raises(ValidationError):
        warehouse.validate_config({"host": "x"})


@pytest.mark.parametrize(
    "operation",
    [
        lambda warehouse, connection: warehouse.validate_credentials({"token": "x"}),
        lambda warehouse, connection: warehouse.verify(connection),
        lambda warehouse, connection: warehouse.describe_error(Exception()),
    ],
    ids=[
        "validate_credentials",
        "verify",
        "describe_error",
    ],
)
def test_flagsmith_warehouse__connection_management__raises_unsupported(
    operation: Callable[[FlagsmithWarehouse, WarehouseConnection], object],
) -> None:
    # Given
    connection = WarehouseConnection(warehouse_type=WarehouseType.FLAGSMITH)

    # When / Then
    with pytest.raises(UnsupportedWarehouseOperation):
        operation(FlagsmithWarehouse(), connection)


def test_get_exposure_buckets__window__reads_managed_warehouse(
    mocker: MockerFixture,
) -> None:
    # Given
    read = mocker.patch.object(flagsmith, "get_exposure_buckets")
    connection = WarehouseConnection(warehouse_type=WarehouseType.FLAGSMITH)

    # When
    buckets = FlagsmithWarehouse().get_exposure_buckets(
        connection,
        environment_key="key",
        feature_name="checkout",
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        granularity="day",
    )

    # Then
    assert buckets is read.return_value
    read.assert_called_once_with(
        environment_key="key",
        feature_name="checkout",
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        granularity="day",
    )


def test_get_results_aggregates__window__reads_managed_warehouse(
    mocker: MockerFixture,
) -> None:
    # Given
    read = mocker.patch.object(flagsmith, "get_results_aggregates")
    connection = WarehouseConnection(warehouse_type=WarehouseType.FLAGSMITH)

    # When
    aggregates = FlagsmithWarehouse().get_results_aggregates(
        connection,
        environment_key="key",
        feature_name="checkout",
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        specs=[],
        granularity="day",
    )

    # Then
    assert aggregates is read.return_value
    read.assert_called_once_with(
        environment_key="key",
        feature_name="checkout",
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        specs=[],
        granularity="day",
    )


def test_get_daily_exposed_identifiers__all_environments__counts_every_exposure_in_window(
    mocker: MockerFixture,
) -> None:
    # Given a warehouse answering with two environments' days
    client = mocker.Mock()
    client.execute.return_value = (
        [
            ("env-a", date(2026, 1, 2), 3, 3),
            ("env-a", date(2026, 1, 3), 2, 4),
            ("env-b", date(2026, 1, 2), 1, 1),
        ],
        [
            ("environment_key", "LowCardinality(String)"),
            ("day", "Date"),
            ("identifiers", "UInt64"),
            ("identifiers_to_date", "UInt64"),
        ],
    )
    get_client = mocker.patch.object(
        flagsmith, "_get_clickhouse_client", return_value=client
    )

    # When
    result = flagsmith.get_daily_exposed_identifiers(
        window_start=WINDOW_START,
        window_end=WINDOW_END,
    )

    # Then every environment's exposures in the window are read
    client.execute.assert_called_once_with(
        DAILY_EXPOSED_IDENTIFIERS_SQL.format(filters=""),
        {
            "exposure_event": "$flag_exposure",
            "window_start": WINDOW_START,
            "window_end": WINDOW_END,
        },
        with_column_types=True,
    )
    # And with the longer timeout of a background read
    get_client.assert_called_once_with(
        send_receive_timeout=flagsmith.CLICKHOUSE_BACKGROUND_QUERY_TIMEOUT_SECONDS,
    )
    client.disconnect.assert_called_once_with()
    assert result == [
        DailyExposedIdentifiers(
            environment_key="env-a",
            day=date(2026, 1, 2),
            identifiers=3,
            identifiers_to_date=3,
        ),
        DailyExposedIdentifiers(
            environment_key="env-a",
            day=date(2026, 1, 3),
            identifiers=2,
            identifiers_to_date=4,
        ),
        DailyExposedIdentifiers(
            environment_key="env-b",
            day=date(2026, 1, 2),
            identifiers=1,
            identifiers_to_date=1,
        ),
    ]


def test_get_daily_exposed_identifiers__environment_and_feature__narrows_read_to_them(
    mocker: MockerFixture,
) -> None:
    # Given
    client = mocker.Mock()
    client.execute.return_value = ([], [])
    mocker.patch.object(flagsmith, "_get_clickhouse_client", return_value=client)

    # When
    result = flagsmith.get_daily_exposed_identifiers(
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        environment_key="env-a",
        feature_name="checkout",
    )

    # Then
    client.execute.assert_called_once_with(
        DAILY_EXPOSED_IDENTIFIERS_SQL.format(
            filters=(
                "\n            AND environment_key = %(environment_key)s"
                "\n            AND feature_name = %(feature_name)s"
            )
        ),
        {
            "exposure_event": "$flag_exposure",
            "window_start": WINDOW_START,
            "window_end": WINDOW_END,
            "environment_key": "env-a",
            "feature_name": "checkout",
        },
        with_column_types=True,
    )
    assert result == []
