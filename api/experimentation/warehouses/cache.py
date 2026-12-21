import hashlib
import json
import typing
from collections.abc import Callable

import structlog
from django.core.cache import cache

from experimentation.dataclasses import (
    MetricEventStats,
    WarehouseEventNames,
    WarehouseEventStats,
)
from experimentation.warehouses.constants import (
    METRIC_EVENT_STATS_CACHE_SECONDS,
    METRIC_EVENT_STATS_EMPTY_CACHE_SECONDS,
    METRIC_EVENT_STATS_FAILURE_CACHE_SECONDS,
)

if typing.TYPE_CHECKING:
    from datetime import datetime

    from experimentation.models import WarehouseConnection

CUSTOMER_EVENT_UNAVAILABLE = "unavailable"

logger = structlog.get_logger("warehouse")


def customer_cache_key(
    kind: str,
    connection: "WarehouseConnection",
    *scope: str,
) -> str:
    """Key cached warehouse reads by the connection's non-secret details, so a
    config or type change can neither serve nor store stale reads. Credentials
    stay out of the key material: they don't determine what the warehouse
    holds, so rotating them keeps the cache valid."""
    details = json.dumps(
        [connection.warehouse_type, connection.config, *scope],
        sort_keys=True,
    )
    digest = hashlib.sha256(details.encode()).hexdigest()[:12]
    return f"experimentation:customer_{kind}:{connection.id}:{digest}"


def cache_warehouse_read_unless_empty(
    cache_key: str,
    warehouse_read: WarehouseEventNames | WarehouseEventStats,
    ttl_seconds: int,
) -> None:
    """A read before the first event lands must not pin "no events" for the TTL."""
    if isinstance(warehouse_read, WarehouseEventNames):
        is_empty = not warehouse_read.events
    else:
        is_empty = not warehouse_read.total_events_received
    if not is_empty:
        cache.set(cache_key, warehouse_read, ttl_seconds)


def read_metric_event_stats_with_cache(
    connection: "WarehouseConnection",
    *,
    environment_key: str,
    event: str,
    window_start: "datetime",
    window_end: "datetime",
    refresh: bool,
    read: Callable[[], MetricEventStats],
    failure_seconds: Callable[[Exception], int] = (
        lambda error: METRIC_EVENT_STATS_FAILURE_CACHE_SECONDS
    ),
) -> MetricEventStats | None:
    """Serve a cached read unless refreshing, and never read while a failure
    is cached. A failed read keeps any cached read in place and serves it;
    empty reads are cached briefly, so new events show up soon."""
    cache_key = customer_cache_key(
        "metric_event_stats",
        connection,
        environment_key,
        event,
        window_start.isoformat(),
        window_end.isoformat(),
    )
    cached = cache.get(cache_key)
    if cached == CUSTOMER_EVENT_UNAVAILABLE:
        return None
    if isinstance(cached, MetricEventStats) and not refresh:
        return cached
    try:
        stats = read()
    except Exception as error:
        logger.warning(
            "connection.metric_event_stats_failed",
            environment__id=connection.environment_id,
            exc_info=True,
        )
        if isinstance(cached, MetricEventStats):
            return cached
        cache.set(cache_key, CUSTOMER_EVENT_UNAVAILABLE, failure_seconds(error))
        return None
    cache.set(
        cache_key,
        stats,
        METRIC_EVENT_STATS_CACHE_SECONDS
        if stats.totals.events
        else METRIC_EVENT_STATS_EMPTY_CACHE_SECONDS,
    )
    return stats
