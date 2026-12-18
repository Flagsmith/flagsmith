import hashlib
import json
import typing

from django.core.cache import cache

from experimentation.dataclasses import (
    MetricEventStats,
    WarehouseEventNames,
    WarehouseEventStats,
)

if typing.TYPE_CHECKING:
    from experimentation.models import WarehouseConnection

CUSTOMER_EVENT_UNAVAILABLE = "unavailable"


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
    warehouse_read: WarehouseEventNames | WarehouseEventStats | MetricEventStats,
    ttl_seconds: int,
) -> None:
    """A read before the first event lands must not pin "no events" for the TTL,
    nor leave an earlier read or failure cached in its place."""
    if isinstance(warehouse_read, WarehouseEventNames):
        is_empty = not warehouse_read.events
    elif isinstance(warehouse_read, MetricEventStats):
        is_empty = not warehouse_read.totals.events
    else:
        is_empty = not warehouse_read.total_events_received
    if is_empty:
        cache.delete(cache_key)
    else:
        cache.set(cache_key, warehouse_read, ttl_seconds)
