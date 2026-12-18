import math
import time
import typing
from collections.abc import Callable
from datetime import date, datetime, timedelta, timezone
from typing import Any, NamedTuple

from experimentation.dataclasses import (
    ConversionBucket,
    ExposureBucket,
    MetricEventDay,
    MetricEventSDK,
    MetricEventStats,
    MetricEventTotals,
    ResultsAggregates,
    WarehouseEventNames,
    WarehouseEventStats,
)
from experimentation.results_query import (
    ResultsQueryBuilder,
    exposure_window_params,
    exposures_cte,
)
from experimentation.warehouses.constants import (
    EVENT_NAMES_LIMIT,
    METRIC_EVENT_SDKS_LIMIT,
)

if typing.TYPE_CHECKING:
    from collections.abc import Sequence

    from experimentation.dataclasses import MetricSpec
    from experimentation.types import ExposureGranularity
    from experimentation.warehouses.dialect import Dialect


class QueryResult(NamedTuple):
    rows: "Sequence[Sequence[Any]]"
    columns: list[str]


QueryRunner = Callable[[str, dict[str, object]], QueryResult]
TimedQueryRunner = Callable[[str, dict[str, object], int], QueryResult]


def budgeted_query_runner(
    run_query: TimedQueryRunner,
    budget_seconds: int,
) -> QueryRunner:
    deadline = time.monotonic() + budget_seconds

    def run_within_budget(query: str, params: dict[str, object]) -> QueryResult:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError()
        return run_query(query, params, math.ceil(remaining))

    return run_within_budget


def event_names_query(dialect: "Dialect") -> str:
    return (
        f"SELECT event FROM {dialect.events_table_name} "
        f"WHERE environment_key = {dialect.param('environment_key')} "
        f"GROUP BY event ORDER BY max(timestamp) DESC LIMIT {dialect.param('limit')}"
    )


def event_stats_query(dialect: "Dialect") -> str:
    return (
        f"SELECT {dialect.count_all()} AS total, "
        f"{dialect.count_distinct('event')} AS unique_events, "
        f"{dialect.max_utc('timestamp')} AS last_event_at "
        f"FROM {dialect.events_table_name} WHERE environment_key = {dialect.param('environment_key')}"
    )


def event_names_query_params(environment_key: str) -> dict[str, str | int]:
    # Fetch one row past the limit so truncation is detectable.
    return {
        "environment_key": environment_key,
        "limit": EVENT_NAMES_LIMIT + 1,
    }


def build_event_names(rows: "Sequence[Sequence[Any]]") -> WarehouseEventNames:
    names = [event for (event,) in rows]
    return WarehouseEventNames(
        events=names[:EVENT_NAMES_LIMIT],
        is_truncated=len(names) > EVENT_NAMES_LIMIT,
    )


def build_event_stats(rows: "Sequence[Sequence[Any]]") -> WarehouseEventStats:
    total, unique, last_event_at = rows[0] if rows else (0, 0, None)
    if last_event_at is not None and last_event_at.tzinfo is None:
        last_event_at = last_event_at.replace(tzinfo=timezone.utc)
    return WarehouseEventStats(
        total_events_received=int(total),
        unique_events_count=int(unique),
        # ClickHouse answers max() over no rows with the epoch, not NULL.
        last_event_at=last_event_at if total else None,
    )


_IDENTIFIED = "identifier != ''"


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


def _metric_event_window_source(dialect: "Dialect") -> str:
    return (
        f"FROM {dialect.events_table_name} "
        f"WHERE environment_key = {dialect.param('environment_key')} "
        f"AND event = {dialect.param('event')} "
        f"AND timestamp >= {dialect.param('window_start')} "
        f"AND timestamp < {dialect.param('window_end')}"
    )


def _metric_event_counts(dialect: "Dialect") -> str:
    return (
        f"{dialect.count_all()} AS total, "
        f"{dialect.count_if(_IDENTIFIED)} AS identified, "
        f"{dialect.count_distinct(f'CASE WHEN {_IDENTIFIED} THEN identifier END')} "
        "AS unique_identities"
    )


def metric_event_totals_query(dialect: "Dialect") -> str:
    return (
        f"SELECT {_metric_event_counts(dialect)}, "
        f"{dialect.max_utc('timestamp')} AS last_event_at "
        f"{_metric_event_window_source(dialect)}"
    )


def metric_event_daily_query(dialect: "Dialect") -> str:
    value = dialect.float_or_null("value")
    return (
        f"SELECT {dialect.time_bucket('timestamp', 'day')} AS bucket, "
        f"{_metric_event_counts(dialect)}, "
        f"sum({value}) AS value_sum, count({value}) AS value_count "
        f"{_metric_event_window_source(dialect)} "
        "GROUP BY bucket ORDER BY bucket"
    )


def metric_event_sdks_query(dialect: "Dialect") -> str:
    return (
        f"SELECT sdk_language, sdk_version, {dialect.count_all()} AS total "
        f"{_metric_event_window_source(dialect)} "
        "GROUP BY sdk_language, sdk_version "
        f"ORDER BY total DESC, sdk_language, sdk_version LIMIT {dialect.param('limit')}"
    )


def build_metric_event_stats(
    *,
    totals_rows: "Sequence[Sequence[Any]]",
    daily_rows: "Sequence[Sequence[Any]]",
    sdk_rows: "Sequence[Sequence[Any]]",
    window_start: datetime,
    window_end: datetime,
    as_of: datetime,
) -> MetricEventStats:
    total, identified, unique_identities, last_event_at = (
        totals_rows[0] if totals_rows else (0, 0, 0, None)
    )
    days_by_date = {
        _as_utc(bucket).date(): MetricEventDay(
            day=_as_utc(bucket).date(),
            events=int(day_total),
            identified_events=int(day_identified),
            unique_identities=int(day_unique_identities),
            value_sum=float(value_sum or 0),
            value_mean=float(value_sum) / int(value_count) if value_count else None,
        )
        for (
            bucket,
            day_total,
            day_identified,
            day_unique_identities,
            value_sum,
            value_count,
        ) in daily_rows
    }
    window_days: list[date] = [
        window_start.date() + timedelta(days=offset)
        for offset in range((window_end - window_start).days)
    ]
    return MetricEventStats(
        as_of=as_of,
        totals=MetricEventTotals(
            events=int(total),
            identified_events=int(identified),
            unique_identities=int(unique_identities),
            last_event_at=_as_utc(last_event_at) if total and last_event_at else None,
        ),
        daily=[
            days_by_date.get(day)
            or MetricEventDay(
                day=day,
                events=0,
                identified_events=0,
                unique_identities=0,
                value_sum=0.0,
                value_mean=None,
            )
            for day in window_days
        ],
        sdks=[
            MetricEventSDK(
                sdk_language=sdk_language or None,
                sdk_version=sdk_version or None,
                events=int(sdk_total),
            )
            for sdk_language, sdk_version, sdk_total in sdk_rows
        ],
    )


def read_metric_event_stats(
    run_query: QueryRunner,
    dialect: "Dialect",
    *,
    environment_key: str,
    event: str,
    window_start: datetime,
    window_end: datetime,
) -> MetricEventStats:
    as_of = datetime.now(timezone.utc)
    params: dict[str, object] = {
        "environment_key": environment_key,
        "event": event,
        "window_start": window_start,
        "window_end": window_end,
        "limit": METRIC_EVENT_SDKS_LIMIT,
    }
    totals_rows, _columns = run_query(metric_event_totals_query(dialect), params)
    daily_rows, _columns = run_query(metric_event_daily_query(dialect), params)
    sdk_rows, _columns = run_query(metric_event_sdks_query(dialect), params)
    return build_metric_event_stats(
        totals_rows=totals_rows,
        daily_rows=daily_rows,
        sdk_rows=sdk_rows,
        window_start=window_start,
        window_end=window_end,
        as_of=as_of,
    )


def exposure_buckets_query(
    dialect: "Dialect", granularity: "ExposureGranularity"
) -> str:
    return (
        exposures_cte(dialect)
        + f"""
SELECT
    quarantined,
    variant,
    {dialect.time_bucket("first_exposure", granularity)} AS bucket,
    {dialect.count_all()} AS first_exposed_identities
FROM exposures
GROUP BY quarantined, variant, bucket
ORDER BY bucket
"""
    )


def read_exposure_buckets(
    run_query: QueryRunner,
    dialect: "Dialect",
    *,
    environment_key: str,
    feature_name: str,
    window_start: "datetime",
    window_end: "datetime",
    granularity: "ExposureGranularity",
) -> list[ExposureBucket]:
    rows, _columns = run_query(
        exposure_buckets_query(dialect, granularity),
        exposure_window_params(
            environment_key=environment_key,
            feature_name=feature_name,
            window_start=window_start,
            window_end=window_end,
        ),
    )
    return [
        ExposureBucket(
            variant=variant,
            bucket=bucket,
            first_exposed_identities=int(first_exposed_identities),
            quarantined=bool(quarantined),
        )
        for quarantined, variant, bucket, first_exposed_identities in rows
    ]


def read_results_aggregates(
    run_query: QueryRunner,
    dialect: "Dialect",
    *,
    environment_key: str,
    feature_name: str,
    window_start: "datetime",
    window_end: "datetime",
    specs: "Sequence[MetricSpec]",
    granularity: "ExposureGranularity",
) -> ResultsAggregates:
    """Run the reads behind one results refresh: per-variant identity counts
    and sufficient statistics, per charted metric the buckets of first
    post-exposure conversions, then exposure buckets.

    Three separate reads, so events landing mid-run can leave the chart's last
    point a few identities off the table until the next refresh."""
    builder = ResultsQueryBuilder(specs, dialect)
    params = builder.params(
        environment_key=environment_key,
        feature_name=feature_name,
        window_start=window_start,
        window_end=window_end,
    )
    rows, columns = run_query(builder.build_query(), params)
    exposure_counts, metric_stats = builder.decode_rows(list(rows), columns)

    conversion_buckets: dict[int, list[ConversionBucket]] = {}
    conversions_query = builder.build_conversions_query(granularity=granularity)
    if conversions_query is not None:
        rows, columns = run_query(conversions_query, params)
        conversion_buckets = builder.decode_conversion_rows(rows, columns)

    return ResultsAggregates(
        specs=list(specs),
        exposure_counts=exposure_counts,
        metric_stats=metric_stats,
        granularity=granularity,
        exposure_buckets=read_exposure_buckets(
            run_query,
            dialect,
            environment_key=environment_key,
            feature_name=feature_name,
            window_start=window_start,
            window_end=window_end,
            granularity=granularity,
        ),
        conversion_buckets=conversion_buckets,
    )
