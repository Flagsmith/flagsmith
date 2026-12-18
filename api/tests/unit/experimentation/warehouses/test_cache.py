from datetime import datetime, timezone

import pytest
from django.core.cache import cache

from experimentation.dataclasses import (
    MetricEventStats,
    MetricEventTotals,
    WarehouseEventNames,
    WarehouseEventStats,
)
from experimentation.warehouses.cache import cache_warehouse_read_unless_empty

AS_OF = datetime(2026, 1, 2, tzinfo=timezone.utc)


@pytest.mark.parametrize(
    "warehouse_read, expected_cached",
    [
        (WarehouseEventNames(events=[], is_truncated=False), False),
        (WarehouseEventStats(total_events_received=0, unique_events_count=0), False),
        (WarehouseEventStats(total_events_received=3, unique_events_count=2), True),
        (WarehouseEventNames(events=["purchase"], is_truncated=False), True),
        (
            MetricEventStats(AS_OF, MetricEventTotals(0, 0, 0, None), [], []),
            False,
        ),
        (
            MetricEventStats(AS_OF, MetricEventTotals(1, 1, 1, AS_OF), [], []),
            True,
        ),
    ],
    ids=[
        "empty_names",
        "zero_stats",
        "populated_stats",
        "populated_names",
        "zero_metric_event_stats",
        "populated_metric_event_stats",
    ],
)
def test_cache_warehouse_read_unless_empty__empty_or_populated_read__caches_only_non_empty_read(
    db: None,
    reset_cache: None,
    warehouse_read: WarehouseEventNames | WarehouseEventStats | MetricEventStats,
    expected_cached: bool,
) -> None:
    # Given / When
    cache_warehouse_read_unless_empty("key", warehouse_read, 60)

    # Then
    assert (cache.get("key") == warehouse_read) is expected_cached
