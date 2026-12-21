from datetime import datetime, timezone
from unittest.mock import MagicMock

import pytest
from django.core.cache import cache
from freezegun.api import FrozenDateTimeFactory
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from experimentation.dataclasses import (
    MetricEventStats,
    MetricEventTotals,
    WarehouseEventNames,
    WarehouseEventStats,
)
from experimentation.models import WarehouseConnection
from experimentation.warehouses.cache import (
    CUSTOMER_EVENT_UNAVAILABLE,
    cache_warehouse_read_unless_empty,
    customer_cache_key,
    read_metric_event_stats_with_cache,
)


@pytest.mark.parametrize(
    "warehouse_read, expected_cached",
    [
        (WarehouseEventNames(events=[], is_truncated=False), False),
        (WarehouseEventStats(total_events_received=0, unique_events_count=0), False),
        (WarehouseEventStats(total_events_received=3, unique_events_count=2), True),
        (WarehouseEventNames(events=["purchase"], is_truncated=False), True),
    ],
    ids=["empty_names", "zero_stats", "populated_stats", "populated_names"],
)
def test_cache_warehouse_read_unless_empty__empty_or_populated_read__caches_only_non_empty_read(
    db: None,
    reset_cache: None,
    warehouse_read: WarehouseEventNames | WarehouseEventStats,
    expected_cached: bool,
) -> None:
    # Given / When
    cache_warehouse_read_unless_empty("key", warehouse_read, 60)

    # Then
    assert (cache.get("key") == warehouse_read) is expected_cached


WINDOW_START = datetime(2026, 1, 1, tzinfo=timezone.utc)
WINDOW_END = datetime(2026, 1, 3, tzinfo=timezone.utc)
AS_OF = datetime(2026, 1, 2, tzinfo=timezone.utc)
GOOD_READ = MetricEventStats(AS_OF, MetricEventTotals(3, 2, 1, AS_OF), [], [])
EMPTY_READ = MetricEventStats(AS_OF, MetricEventTotals(0, 0, 0, None), [], [])
FRESH_READ = MetricEventStats(AS_OF, MetricEventTotals(5, 4, 2, AS_OF), [], [])
READ_ERROR = ConnectionError("warehouse unreachable")

CachedEntry = MetricEventStats | str | None
ReadOutcome = MetricEventStats | Exception


def _cache_key(connection: WarehouseConnection) -> str:
    return customer_cache_key(
        "metric_event_stats",
        connection,
        "env-key",
        "purchase",
        WINDOW_START.isoformat(),
        WINDOW_END.isoformat(),
    )


def _read_with_cache(
    connection: WarehouseConnection,
    read: MagicMock,
    refresh: bool,
) -> MetricEventStats | None:
    return read_metric_event_stats_with_cache(
        connection,
        environment_key="env-key",
        event="purchase",
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        refresh=refresh,
        read=read,
    )


@pytest.mark.parametrize("refresh", [False, True], ids=["cached", "refresh"])
@pytest.mark.parametrize(
    "read_outcome",
    [FRESH_READ, EMPTY_READ, READ_ERROR],
    ids=["read-non-empty", "read-empty", "read-fails"],
)
def test_read_metric_event_stats_with_cache__failure_cached__returns_none_without_reading(
    warehouse_connection: WarehouseConnection,
    reset_cache: None,
    mocker: MockerFixture,
    refresh: bool,
    read_outcome: ReadOutcome,
) -> None:
    # Given
    cache.set(_cache_key(warehouse_connection), CUSTOMER_EVENT_UNAVAILABLE, 60)
    read = mocker.Mock(side_effect=[read_outcome])

    # When
    result = _read_with_cache(warehouse_connection, read, refresh)

    # Then
    assert result is None
    read.assert_not_called()
    assert cache.get(_cache_key(warehouse_connection)) == CUSTOMER_EVENT_UNAVAILABLE


@pytest.mark.parametrize("cached", [GOOD_READ, EMPTY_READ], ids=["good", "empty"])
@pytest.mark.parametrize(
    "read_outcome",
    [FRESH_READ, EMPTY_READ, READ_ERROR],
    ids=["read-non-empty", "read-empty", "read-fails"],
)
def test_read_metric_event_stats_with_cache__read_cached_without_refresh__returns_cached_read(
    warehouse_connection: WarehouseConnection,
    reset_cache: None,
    mocker: MockerFixture,
    cached: MetricEventStats,
    read_outcome: ReadOutcome,
) -> None:
    # Given
    cache.set(_cache_key(warehouse_connection), cached, 300)
    read = mocker.Mock(side_effect=[read_outcome])

    # When
    result = _read_with_cache(warehouse_connection, read, refresh=False)

    # Then
    assert result == cached
    read.assert_not_called()


@pytest.mark.parametrize(
    "cached, refresh, read_outcome, expected, expected_cached, expected_ttl",
    [
        (GOOD_READ, True, FRESH_READ, FRESH_READ, FRESH_READ, 300),
        (GOOD_READ, True, EMPTY_READ, EMPTY_READ, EMPTY_READ, 60),
        (GOOD_READ, True, READ_ERROR, GOOD_READ, GOOD_READ, 300),
        (EMPTY_READ, True, FRESH_READ, FRESH_READ, FRESH_READ, 300),
        (EMPTY_READ, True, EMPTY_READ, EMPTY_READ, EMPTY_READ, 60),
        (EMPTY_READ, True, READ_ERROR, EMPTY_READ, EMPTY_READ, 300),
        (None, False, FRESH_READ, FRESH_READ, FRESH_READ, 300),
        (None, False, EMPTY_READ, EMPTY_READ, EMPTY_READ, 60),
        (None, False, READ_ERROR, None, CUSTOMER_EVENT_UNAVAILABLE, 60),
        (None, True, FRESH_READ, FRESH_READ, FRESH_READ, 300),
        (None, True, EMPTY_READ, EMPTY_READ, EMPTY_READ, 60),
        (None, True, READ_ERROR, None, CUSTOMER_EVENT_UNAVAILABLE, 60),
    ],
    ids=[
        "good-refresh-read-non-empty",
        "good-refresh-read-empty",
        "good-refresh-read-fails",
        "empty-refresh-read-non-empty",
        "empty-refresh-read-empty",
        "empty-refresh-read-fails",
        "nothing-read-non-empty",
        "nothing-read-empty",
        "nothing-read-fails",
        "nothing-refresh-read-non-empty",
        "nothing-refresh-read-empty",
        "nothing-refresh-read-fails",
    ],
)
def test_read_metric_event_stats_with_cache__read_runs__returns_and_caches_outcome(
    warehouse_connection: WarehouseConnection,
    reset_cache: None,
    freezer: FrozenDateTimeFactory,
    mocker: MockerFixture,
    log: StructuredLogCapture,
    cached: CachedEntry,
    refresh: bool,
    read_outcome: ReadOutcome,
    expected: MetricEventStats | None,
    expected_cached: CachedEntry,
    expected_ttl: int,
) -> None:
    # Given
    if cached is not None:
        cache.set(_cache_key(warehouse_connection), cached, 300)
    read = mocker.Mock(side_effect=[read_outcome])

    # When
    result = _read_with_cache(warehouse_connection, read, refresh)

    # Then
    assert result == expected
    read.assert_called_once_with()
    assert [event["event"] for event in log.events] == (
        ["connection.metric_event_stats_failed"] if read_outcome is READ_ERROR else []
    )
    freezer.tick(expected_ttl - 1)
    assert cache.get(_cache_key(warehouse_connection)) == expected_cached
    freezer.tick(2)
    assert cache.get(_cache_key(warehouse_connection)) is None


def test_read_metric_event_stats_with_cache__read_fails_after_concurrent_populate__keeps_cached_read(
    warehouse_connection: WarehouseConnection,
    reset_cache: None,
) -> None:
    # Given
    def read() -> MetricEventStats:
        cache.set(_cache_key(warehouse_connection), FRESH_READ, 300)
        raise READ_ERROR

    # When
    result = read_metric_event_stats_with_cache(
        warehouse_connection,
        environment_key="env-key",
        event="purchase",
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        refresh=False,
        read=read,
    )

    # Then
    assert result is None
    assert cache.get(_cache_key(warehouse_connection)) == FRESH_READ
