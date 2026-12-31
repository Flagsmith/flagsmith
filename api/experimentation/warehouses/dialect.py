from collections.abc import Mapping, Sequence
from typing import Protocol

from experimentation.types import ExposureGranularity


class Dialect(Protocol):
    """The SQL fragments that differ between warehouses. A warehouse needing a
    differently shaped query overrides that query in its provider instead."""

    events_table_name: str

    def param(self, name: str) -> str: ...

    def in_list(self, expr: str, name: str, size: int) -> str: ...

    def list_params(self, name: str, values: Sequence[str]) -> dict[str, object]: ...

    def count_all(self) -> str: ...

    def count_if(self, cond: str) -> str: ...

    def count_distinct(self, expr: str) -> str: ...

    def any_value(self, expr: str) -> str: ...

    def time_bucket(self, expr: str, granularity: ExposureGranularity) -> str: ...

    def max_utc(self, expr: str) -> str:
        """Typed as UTC, so the driver never decodes it in the server's timezone."""
        ...

    def float_or_zero(self, expr: str) -> str: ...

    def float_or_null(self, expr: str) -> str: ...

    def sum_if(self, expr: str, cond: str) -> str:
        """Zero, not NULL, when no row matches."""
        ...

    def avg_if(self, expr: str, cond: str) -> str:
        """Zero, not NULL, when no row matches."""
        ...

    def min_if(self, expr: str, cond: str) -> str:
        """NULL when no row matches."""
        ...

    def bool_to_number(self, expr: str) -> str: ...

    def zip_unnest(self, arrays: Mapping[str, Sequence[str]]) -> str:
        """One row per array position, each array's element in the column its key names."""
        ...


_CLICKHOUSE_BUCKET_FUNCTIONS: dict[ExposureGranularity, str] = {
    "hour": "toStartOfHour",
    "day": "toStartOfDay",
}


class ClickHouseDialect:
    events_table_name = "events"

    def param(self, name: str) -> str:
        return f"%({name})s"

    def in_list(self, expr: str, name: str, size: int) -> str:
        return f"{expr} IN {self.param(name)}"

    def list_params(self, name: str, values: Sequence[str]) -> dict[str, object]:
        return {name: list(values)}

    def count_all(self) -> str:
        return "count()"

    def count_if(self, cond: str) -> str:
        return f"countIf({cond})"

    def count_distinct(self, expr: str) -> str:
        return f"uniqExact({expr})"

    def any_value(self, expr: str) -> str:
        return f"any({expr})"

    def time_bucket(self, expr: str, granularity: ExposureGranularity) -> str:
        return f"{_CLICKHOUSE_BUCKET_FUNCTIONS[granularity]}({expr}, 'UTC')"

    def max_utc(self, expr: str) -> str:
        return f"toTimeZone(max({expr}), 'UTC')"

    def float_or_zero(self, expr: str) -> str:
        return f"toFloat64OrZero({expr})"

    def float_or_null(self, expr: str) -> str:
        return f"if(match({expr}, '{_NUMERIC_PATTERN}'), toFloat64OrNull({expr}), NULL)"

    def sum_if(self, expr: str, cond: str) -> str:
        return f"sumIf({expr}, {cond})"

    def avg_if(self, expr: str, cond: str) -> str:
        return f"if({self.count_if(cond)} > 0, avgIf({expr}, {cond}), 0)"

    def min_if(self, expr: str, cond: str) -> str:
        return f"minIfOrNull({expr}, {cond})"

    def bool_to_number(self, expr: str) -> str:
        return expr

    def zip_unnest(self, arrays: Mapping[str, Sequence[str]]) -> str:
        return "ARRAY JOIN " + ", ".join(
            f"[{', '.join(values)}] AS {alias}" for alias, values in arrays.items()
        )


CLICKHOUSE_DIALECT = ClickHouseDialect()

_BUCKET_SECONDS: dict[ExposureGranularity, int] = {
    "hour": 3600,
    "day": 86400,
}

_BUCKET_UNITS: dict[ExposureGranularity, str] = {
    "hour": "hour",
    "day": "day",
}


class DatabricksDialect:
    events_table_name = "events"

    def param(self, name: str) -> str:
        return f":{name}"

    def in_list(self, expr: str, name: str, size: int) -> str:
        markers = ", ".join(self.param(f"{name}_{i}") for i in range(size))
        return f"{expr} IN ({markers})"

    def list_params(self, name: str, values: Sequence[str]) -> dict[str, object]:
        return {f"{name}_{i}": value for i, value in enumerate(values)}

    def count_all(self) -> str:
        return "count(*)"

    def count_if(self, cond: str) -> str:
        return f"count_if({cond})"

    def count_distinct(self, expr: str) -> str:
        return f"count(DISTINCT {expr})"

    def any_value(self, expr: str) -> str:
        return f"any_value({expr})"

    def time_bucket(self, expr: str, granularity: ExposureGranularity) -> str:
        seconds = _BUCKET_SECONDS[granularity]
        return f"timestamp_seconds(floor(unix_seconds({expr}) / {seconds}) * {seconds})"

    def max_utc(self, expr: str) -> str:
        return f"max({expr})"

    def float_or_zero(self, expr: str) -> str:
        return f"coalesce(try_cast({expr} AS DOUBLE), 0)"

    def float_or_null(self, expr: str) -> str:
        return (
            f"CASE WHEN {expr} RLIKE '{_NUMERIC_PATTERN}' "
            f"THEN try_cast({expr} AS DOUBLE) END"
        )

    def sum_if(self, expr: str, cond: str) -> str:
        return f"coalesce(sum(CASE WHEN {cond} THEN {expr} END), 0)"

    def avg_if(self, expr: str, cond: str) -> str:
        return f"coalesce(avg(CASE WHEN {cond} THEN {expr} END), 0)"

    def min_if(self, expr: str, cond: str) -> str:
        return f"min(CASE WHEN {cond} THEN {expr} END)"

    def bool_to_number(self, expr: str) -> str:
        return f"CAST({expr} AS INT)"

    def zip_unnest(self, arrays: Mapping[str, Sequence[str]]) -> str:
        zipped = ", ".join(f"array({', '.join(values)})" for values in arrays.values())
        return f"LATERAL VIEW inline(arrays_zip({zipped})) AS {', '.join(arrays)}"


DATABRICKS_DIALECT = DatabricksDialect()

_NUMERIC_PATTERN = (
    "^[-+]?([0-9]{1,30}([.][0-9]{0,30})?|[.][0-9]{1,30})([eE][-+]?[0-9]{1,2})?$"
)


class PostgresDialect:
    """Timestamp columns must be TIMESTAMPTZ. ``float_or_zero`` casts up to 30
    integer and 30 fractional digits with a 2-digit exponent (about 1e129 at
    most); anything else, including inf and nan, reads as 0, or as NULL from
    ``float_or_null``."""

    def __init__(self, events_table_name: str = "events") -> None:
        self.events_table_name = events_table_name

    def param(self, name: str) -> str:
        return f"%({name})s"

    def in_list(self, expr: str, name: str, size: int) -> str:
        return f"{expr} = ANY({self.param(name)})"

    def list_params(self, name: str, values: Sequence[str]) -> dict[str, object]:
        return {name: list(values)}

    def count_all(self) -> str:
        return "count(*)"

    def count_if(self, cond: str) -> str:
        return f"count(*) FILTER (WHERE {cond})"

    def count_distinct(self, expr: str) -> str:
        return f"count(DISTINCT {expr})"

    def any_value(self, expr: str) -> str:
        # any_value() needs PostgreSQL 16.
        return f"min({expr})"

    def time_bucket(self, expr: str, granularity: ExposureGranularity) -> str:
        unit = _BUCKET_UNITS[granularity]
        return f"date_trunc('{unit}', {expr} AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'"

    def max_utc(self, expr: str) -> str:
        return f"max({expr})"

    def float_or_zero(self, expr: str) -> str:
        return (
            f"CASE WHEN {expr} ~ '{_NUMERIC_PATTERN}' "
            f"THEN ({expr})::double precision ELSE 0 END"
        )

    def float_or_null(self, expr: str) -> str:
        return (
            f"CASE WHEN {expr} ~ '{_NUMERIC_PATTERN}' "
            f"THEN ({expr})::double precision END"
        )

    def sum_if(self, expr: str, cond: str) -> str:
        return f"coalesce(sum({expr}) FILTER (WHERE {cond}), 0)"

    def avg_if(self, expr: str, cond: str) -> str:
        return f"coalesce(avg({expr}) FILTER (WHERE {cond}), 0)"

    def min_if(self, expr: str, cond: str) -> str:
        return f"min({expr}) FILTER (WHERE {cond})"

    def bool_to_number(self, expr: str) -> str:
        return f"({expr})::int"

    def zip_unnest(self, arrays: Mapping[str, Sequence[str]]) -> str:
        zipped = ", ".join(f"ARRAY[{', '.join(values)}]" for values in arrays.values())
        return f"CROSS JOIN LATERAL unnest({zipped}) AS zipped({', '.join(arrays)})"


POSTGRES_DIALECT = PostgresDialect()


class SnowflakeDialect:
    """Timestamp columns must be TIMESTAMP_NTZ holding UTC. ``float_or_zero``
    and ``float_or_null`` cast the same values as ``PostgresDialect``."""

    events_table_name = "events"

    def param(self, name: str) -> str:
        return f"%({name})s"

    def in_list(self, expr: str, name: str, size: int) -> str:
        markers = ", ".join(self.param(f"{name}_{i}") for i in range(size))
        return f"{expr} IN ({markers})"

    def list_params(self, name: str, values: Sequence[str]) -> dict[str, object]:
        return {f"{name}_{i}": value for i, value in enumerate(values)}

    def count_all(self) -> str:
        return "count(*)"

    def count_if(self, cond: str) -> str:
        return f"coalesce(count_if({cond}), 0)"

    def count_distinct(self, expr: str) -> str:
        return f"count(DISTINCT {expr})"

    def any_value(self, expr: str) -> str:
        return f"any_value({expr})"

    def time_bucket(self, expr: str, granularity: ExposureGranularity) -> str:
        return f"date_trunc('{_BUCKET_UNITS[granularity]}', {expr})"

    def max_utc(self, expr: str) -> str:
        return f"max({expr})"

    def float_or_zero(self, expr: str) -> str:
        return (
            f"iff(regexp_like({expr}, '{_NUMERIC_PATTERN}'), try_to_double({expr}), 0)"
        )

    def float_or_null(self, expr: str) -> str:
        return f"iff(regexp_like({expr}, '{_NUMERIC_PATTERN}'), try_to_double({expr}), NULL)"

    def sum_if(self, expr: str, cond: str) -> str:
        return f"coalesce(sum(iff({cond}, {expr}, NULL)), 0)"

    def avg_if(self, expr: str, cond: str) -> str:
        return f"coalesce(avg(iff({cond}, {expr}, NULL)), 0)"

    def min_if(self, expr: str, cond: str) -> str:
        return f"min(iff({cond}, {expr}, NULL))"

    def bool_to_number(self, expr: str) -> str:
        return f"iff({expr}, 1, 0)"

    def zip_unnest(self, arrays: Mapping[str, Sequence[str]]) -> str:
        size = max(len(values) for values in arrays.values())
        columns = ", ".join(
            f"decode(position, {', '.join(f'{i}, {value}' for i, value in enumerate(values))}) AS {alias}"
            for alias, values in arrays.items()
        )
        positions = ", ".join(f"({i})" for i in range(size))
        return (
            f"CROSS JOIN LATERAL (SELECT {columns} "
            f"FROM VALUES {positions} AS positions(position)) AS zipped"
        )


SNOWFLAKE_DIALECT = SnowflakeDialect()
