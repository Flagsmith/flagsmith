from collections import defaultdict
from datetime import datetime, timedelta
from typing import Iterable, TypeVar, cast

import structlog
from common.core.utils import is_saas, using_database_replica
from dateutil.relativedelta import relativedelta
from django.conf import settings
from django.db.models import Manager, Model, Q, QuerySet, Sum
from django.utils import timezone
from rest_framework.exceptions import NotFound

from app_analytics import constants
from app_analytics.dataclasses import FeatureEvaluationData, UsageData
from app_analytics.influxdb_wrapper import (
    get_events_for_organisation,
)
from app_analytics.influxdb_wrapper import (
    get_feature_evaluation_data as get_feature_evaluation_data_from_influxdb,
)
from app_analytics.influxdb_wrapper import (
    get_usage_data as get_usage_data_from_influxdb,
)
from app_analytics.mappers import map_annotated_api_usage_buckets_to_usage_data
from app_analytics.models import (
    APIUsageBucket,
    FeatureEvaluationBucket,
)
from app_analytics.types import (
    AnnotatedAPIUsageBucket,
    Labels,
    PeriodType,
    UsageGroupByType,
)
from environments.models import Environment
from features.models import Feature
from organisations.models import Organisation, OrganisationSubscriptionInformationCache

logger = structlog.get_logger("app_analytics")

ManagerType = TypeVar("ManagerType", bound=Manager[Model])


def using_analytics_replica(manager: ManagerType) -> ManagerType:
    if "analytics" in settings.DATABASES:
        return manager
    return using_database_replica(manager)


def get_usage_data(
    organisation: Organisation,
    environment_id: int | None = None,
    project_id: int | None = None,
    period: PeriodType | None = None,
    labels_filter: Labels | None = None,
    group_by: UsageGroupByType | None = None,
) -> list[UsageData]:
    sub_cache = (
        using_database_replica(OrganisationSubscriptionInformationCache.objects)
        .filter(organisation=organisation)
        .first()
    )

    date_start, date_stop = _get_start_date_and_stop_date_for_subscribed_organisation(
        sub_cache=sub_cache,
        period=period,
    )

    if settings.USE_POSTGRES_FOR_ANALYTICS:
        return get_usage_data_from_local_db(
            organisation=organisation,
            environment_id=environment_id,
            project_id=project_id,
            date_start=date_start,
            date_stop=date_stop,
            labels_filter=labels_filter,
            group_by=group_by,
        )

    if settings.INFLUXDB_TOKEN:
        return get_usage_data_from_influxdb(
            organisation_id=organisation.id,
            environment_id=environment_id,
            project_id=project_id,
            date_start=date_start,
            date_stop=date_stop,
            labels_filter=labels_filter,
            group_by=group_by,
        )

    logger.warning(
        "no-analytics-database-configured",
        details=constants.NO_ANALYTICS_DATABASE_CONFIGURED_WARNING,
    )
    return []


def _get_api_usage_bucket_qs(
    project_ids_by_environment_id: dict[int, int],
    environment_id: int | None = None,
    project_id: int | None = None,
    labels_filter: Labels | None = None,
) -> QuerySet[APIUsageBucket]:
    environment_ids = project_ids_by_environment_id.keys()
    qs = using_analytics_replica(APIUsageBucket.objects).filter(
        environment_id__in=environment_ids,
        bucket_size=constants.ANALYTICS_READ_BUCKET_SIZE,
    )
    if project_id:
        env_ids_in_project = [
            env_id
            for env_id, env_project_id in project_ids_by_environment_id.items()
            if env_project_id == project_id
        ]
        qs = qs.filter(environment_id__in=env_ids_in_project)

    if environment_id:
        qs = qs.filter(environment_id=environment_id)

    if labels_filter:
        qs = qs.filter(labels__contains=labels_filter)

    return qs


def _annotate_buckets(
    qs: QuerySet[APIUsageBucket],
    *group_columns: str,
) -> Iterable[AnnotatedAPIUsageBucket]:
    return cast(
        Iterable[AnnotatedAPIUsageBucket],
        qs.order_by("created_at__date", *group_columns)
        .values("created_at__date", "resource", "labels", *group_columns)
        .annotate(count=Sum("total_count")),
    )


def _aggregate_buckets(qs: QuerySet[APIUsageBucket]) -> list[UsageData]:
    return map_annotated_api_usage_buckets_to_usage_data(_annotate_buckets(qs))


def get_usage_data_from_local_db(
    organisation: Organisation,
    environment_id: int | None = None,
    project_id: int | None = None,
    date_start: datetime | None = None,
    date_stop: datetime | None = None,
    labels_filter: Labels | None = None,
    group_by: UsageGroupByType | None = None,
) -> list[UsageData]:
    if date_start is None:
        date_start = timezone.now() - timedelta(days=30)
    if date_stop is None:
        date_stop = timezone.now()

    project_ids_by_environment_id = _get_project_ids_by_environment_id_for_org(
        organisation
    )
    qs = _get_api_usage_bucket_qs(
        project_ids_by_environment_id,
        environment_id=environment_id,
        project_id=project_id,
        labels_filter=labels_filter,
    ).filter(
        created_at__date__lte=date_stop,
        created_at__date__gt=date_start,
    )
    if not group_by:
        return _aggregate_buckets(qs)

    # Always annotate per environment, then roll up to project in _group_bucket.
    return map_annotated_api_usage_buckets_to_usage_data(
        _group_bucket(row, project_ids_by_environment_id, group_by)
        for row in _annotate_buckets(qs, "environment_id")
    )


def _group_bucket(
    row: AnnotatedAPIUsageBucket,
    project_ids_by_environment_id: dict[int, int],
    group_by: UsageGroupByType,
) -> AnnotatedAPIUsageBucket:
    environment_id = cast(int, row["environment_id"])
    return AnnotatedAPIUsageBucket(
        created_at__date=row["created_at__date"],
        resource=row["resource"],
        labels=row["labels"],
        count=row["count"],
        project_id=project_ids_by_environment_id[environment_id],
        environment_id=environment_id if group_by == "environment" else None,
    )


def get_usage_data_from_local_db_for_window(
    organisation: Organisation,
    date_start: datetime,
    date_stop: datetime,
    project_id: int | None = None,
    group_by: UsageGroupByType | None = None,
) -> list[UsageData]:
    project_ids_by_environment_id = _get_project_ids_by_environment_id_for_org(
        organisation
    )
    qs = _get_api_usage_bucket_qs(
        project_ids_by_environment_id,
        project_id=project_id,
    ).filter(
        created_at__gte=date_start,
        created_at__lt=date_stop,
    )
    if not group_by:
        return _aggregate_buckets(qs)

    return map_annotated_api_usage_buckets_to_usage_data(
        _group_bucket(row, project_ids_by_environment_id, group_by)
        for row in _annotate_buckets(qs, "environment_id")
    )


def get_usage_data_for_window(
    organisation: Organisation,
    date_start: datetime,
    date_stop: datetime,
    project_id: int | None = None,
) -> list[UsageData]:
    """
    Return per-resource API-call counts for an explicit datetime window.

    Mirrors ``get_usage_data`` but at full datetime
    resolution, so callers can request a window finer than a day.
    """
    if settings.USE_POSTGRES_FOR_ANALYTICS:
        return get_usage_data_from_local_db_for_window(
            organisation,
            date_start=date_start,
            date_stop=date_stop,
            project_id=project_id,
        )

    if settings.INFLUXDB_TOKEN:
        return get_usage_data_from_influxdb(
            organisation_id=organisation.id,
            project_id=project_id,
            date_start=date_start,
            date_stop=date_stop,
        )

    logger.warning(
        "no-analytics-database-configured",
        details=constants.NO_ANALYTICS_DATABASE_CONFIGURED_WARNING,
    )
    return []


def get_top_organisations_from_local_db(
    date_start: datetime,
) -> dict[int, int]:
    """
    Return a mapping of organisation ID to total API call count from the
    Postgres analytics database, for all organisations with usage since
    ``date_start``.  Non-SaaS deployments only.
    """
    if is_saas():
        raise RuntimeError("Must not run in SaaS mode")

    environment_id_to_organisation_id: dict[int, int] = dict(
        using_database_replica(Environment.objects).values_list(
            "id", "project__organisation_id"
        )
    )

    usage_per_environment = (
        APIUsageBucket.objects.filter(
            created_at__gte=date_start,
            bucket_size=constants.ANALYTICS_READ_BUCKET_SIZE,
        )
        .values("environment_id")
        .annotate(total=Sum("total_count"))
    )

    calls_per_organisation: defaultdict[int, int] = defaultdict(int)
    for row in usage_per_environment:
        organisation_id = environment_id_to_organisation_id.get(row["environment_id"])
        if organisation_id is not None:
            calls_per_organisation[organisation_id] += row["total"]

    return dict(calls_per_organisation)


def get_total_events_count(
    organisation: Organisation,
    date_start: datetime | None = None,
    date_stop: datetime | None = None,
) -> int:
    """
    Return total number of events for an organisation for a range, or last 30 days
    """
    today = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    date_start = date_start or (today - timedelta(days=30))
    date_stop = date_stop or today
    if settings.USE_POSTGRES_FOR_ANALYTICS:
        count: int = APIUsageBucket.objects.filter(
            environment_id__in=_get_environment_ids_for_org(organisation),
            created_at__date__lte=date_stop,
            created_at__date__gt=date_start,
            bucket_size=constants.ANALYTICS_READ_BUCKET_SIZE,
        ).aggregate(total_count=Sum("total_count"))["total_count"]
    else:
        count = get_events_for_organisation(
            organisation.id,
            date_start=date_start,
            date_stop=date_stop,
        )
    return count


def get_feature_evaluation_data(
    feature: Feature,
    environment_id: int,
    period_days: int = 30,
    labels_filter: Labels | None = None,
) -> list[FeatureEvaluationData]:
    if settings.USE_POSTGRES_FOR_ANALYTICS:
        return get_feature_evaluation_data_from_local_db(
            feature=feature,
            environment_id=environment_id,
            period_days=period_days,
            labels_filter=labels_filter,
        )

    if settings.INFLUXDB_TOKEN:
        return get_feature_evaluation_data_from_influxdb(
            feature_name=feature.name,
            environment_id=environment_id,
            period_days=period_days,
            labels_filter=labels_filter,
        )

    logger.warning(
        "no-analytics-database-configured",
        details=constants.NO_ANALYTICS_DATABASE_CONFIGURED_WARNING,
    )
    return []


def get_feature_evaluation_data_from_local_db(
    feature: Feature,
    environment_id: int,
    period_days: int = 30,
    labels_filter: Labels | None = None,
) -> list[FeatureEvaluationData]:
    filter = Q(
        environment_id=environment_id,
        bucket_size=constants.ANALYTICS_READ_BUCKET_SIZE,
        feature_name=feature.name,
        created_at__date__lte=timezone.now(),
        created_at__date__gt=timezone.now() - timedelta(days=period_days),
    )
    if labels_filter:
        filter &= Q(labels__contains=labels_filter)
    feature_evaluation_data = (
        using_analytics_replica(FeatureEvaluationBucket.objects)
        .filter(filter)
        .order_by("created_at__date")
        .values("created_at__date", "feature_name", "environment_id", "labels")
        .annotate(count=Sum("total_count"))
    )
    usage_list = []
    for data in feature_evaluation_data:
        usage_list.append(
            FeatureEvaluationData(
                day=data["created_at__date"],
                count=data["count"],
                labels=data["labels"],
            )
        )
    return usage_list


def _get_environment_ids_for_org(organisation: Organisation) -> list[int]:
    # Evaluate the queryset because the analytics database has no environments table
    return list(
        using_database_replica(Environment.objects)
        .filter(project__organisation=organisation)
        .values_list("id", flat=True)
    )


def _get_project_ids_by_environment_id_for_org(
    organisation: Organisation,
) -> dict[int, int]:
    return dict(
        using_database_replica(Environment.objects)
        .filter(project__organisation=organisation)
        .values_list("id", "project_id")
    )


def _get_start_date_and_stop_date_for_subscribed_organisation(
    sub_cache: OrganisationSubscriptionInformationCache | None,
    period: PeriodType | None = None,
) -> tuple[datetime | None, datetime | None]:
    """
    Populate start and stop date for the given period
    from the organisation's subscription information.
    """
    now = timezone.now()

    match period:
        case constants.CURRENT_BILLING_PERIOD:
            if sub_cache and sub_cache.current_billing_term_starts_at:
                starts_at = sub_cache.current_billing_term_starts_at
            else:
                raise NotFound("No billing periods found for this organisation.")

            month_delta = relativedelta(now, starts_at).months
            date_start = relativedelta(months=month_delta) + starts_at
            return date_start, now

        case constants.PREVIOUS_BILLING_PERIOD:
            if sub_cache and sub_cache.current_billing_term_starts_at:
                starts_at = sub_cache.current_billing_term_starts_at
            else:
                raise NotFound("No billing periods found for this organisation.")

            month_delta = relativedelta(now, starts_at).months - 1
            month_delta += relativedelta(now, starts_at).years * 12
            date_start = relativedelta(months=month_delta) + starts_at
            date_stop = relativedelta(months=month_delta + 1) + starts_at
            return date_start, date_stop

        case constants.NINETY_DAY_PERIOD:
            date_start = now - relativedelta(days=90)
            return date_start, now

    return None, None
