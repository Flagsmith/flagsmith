from datetime import UTC, date, datetime, timedelta

import pytest
from django.utils import timezone
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from rest_framework.exceptions import NotFound

from app_analytics.analytics_db_service import (
    get_feature_evaluation_data,
    get_feature_evaluation_data_from_local_db,
    get_top_organisations_from_local_db,
    get_total_events_count,
    get_usage_data,
    get_usage_data_for_window,
    get_usage_data_from_local_db,
    get_usage_data_from_local_db_for_window,
)
from app_analytics.constants import (
    ANALYTICS_READ_BUCKET_SIZE,
    CURRENT_BILLING_PERIOD,
    PREVIOUS_BILLING_PERIOD,
)
from app_analytics.dataclasses import FeatureEvaluationData, UsageData
from app_analytics.models import (
    APIUsageBucket,
    FeatureEvaluationBucket,
    Resource,
)
from app_analytics.types import PeriodType
from environments.models import Environment
from features.models import Feature
from organisations.models import (
    Organisation,
    OrganisationSubscriptionInformationCache,
)
from projects.models import Project


@pytest.fixture
def usage_buckets_per_environment(
    environment: Environment,
    environment_two: Environment,
    project_two_environment: Environment,
) -> None:
    for environment_id in [
        environment.id,
        environment_two.id,
        project_two_environment.id,
    ]:
        for resource in [Resource.FLAGS, Resource.IDENTITIES]:
            APIUsageBucket.objects.create(
                environment_id=environment_id,
                resource=resource,
                total_count=10,
                bucket_size=ANALYTICS_READ_BUCKET_SIZE,
                created_at=timezone.now(),
            )


@pytest.fixture
def cache(organisation: Organisation) -> OrganisationSubscriptionInformationCache:  # type: ignore[misc]
    yield OrganisationSubscriptionInformationCache.objects.create(
        organisation=organisation,
        current_billing_term_starts_at=timezone.now() - timedelta(days=20),
        current_billing_term_ends_at=timezone.now() + timedelta(days=10),
        api_calls_24h=2000,
        api_calls_7d=12000,
        api_calls_30d=38000,
        allowed_seats=5,
        allowed_30d_api_calls=40000,
    )


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data_from_local_db__multiple_buckets__returns_aggregated_daily_data(  # type: ignore[no-untyped-def]
    organisation, environment, settings
):
    environment_id = environment.id
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size

    # Given - some initial data
    for i in range(31):
        bucket_created_at = now - timedelta(days=i)
        for resource in Resource:
            APIUsageBucket.objects.create(
                environment_id=environment_id,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size,
                created_at=bucket_created_at,
            )
            # create another bucket after `read_bucket_size` minutes to make sure we have more than one bucket in day
            APIUsageBucket.objects.create(
                environment_id=environment_id,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size,
                created_at=bucket_created_at - timedelta(minutes=read_bucket_size),
            )
            # some data in different bucket
            APIUsageBucket.objects.create(
                environment_id=environment_id,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size - 1,
                created_at=bucket_created_at,
            )
            # some data in different environment
            APIUsageBucket.objects.create(
                environment_id=999999,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size,
                created_at=bucket_created_at,
            )

    # When
    usage_data_list = get_usage_data_from_local_db(organisation)

    # Then
    assert len(usage_data_list) == 30
    today = date.today()
    for count, data in enumerate(usage_data_list):
        assert data.flags == 20
        assert data.environment_document == 20
        assert data.identities == 20
        assert data.traits == 20
        assert data.day == today - timedelta(days=29 - count)


@pytest.mark.use_analytics_db
def test_get_usage_data_from_local_db__project_id_filter__returns_filtered_data(  # type: ignore[no-untyped-def]
    organisation: Organisation,
    project: Project,
    project_two: Project,
    environment: Environment,
    environment_two: Environment,
    project_two_environment: Environment,
    settings: SettingsWrapper,
):
    # Given
    environment_id = environment.id
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size
    total_count = 10

    # crate one bucket for every environment
    for environment_id in [
        environment.id,
        environment_two.id,
        project_two_environment.id,
    ]:
        APIUsageBucket.objects.create(
            environment_id=environment_id,
            resource=Resource.FLAGS,
            total_count=total_count,
            bucket_size=read_bucket_size,
            created_at=now,
        )
    # When
    usage_data_for_project_one = get_usage_data_from_local_db(
        organisation, project_id=project.id
    )
    usage_data_for_project_two = get_usage_data_from_local_db(
        organisation, project_id=project_two.id
    )

    # Then
    assert len(usage_data_for_project_one) == 1
    assert len(usage_data_for_project_two) == 1
    assert (
        list(usage_data_for_project_one)[0].flags == total_count * 2
    )  # 2 environments
    assert list(usage_data_for_project_two)[0].flags == total_count  # 1 environment


@pytest.mark.use_analytics_db
def test_get_usage_data_from_local_db__environment_filter__returns_expected(
    organisation: Organisation,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    environment_id = environment.id
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size

    bucket_created_at = now - timedelta(days=1)
    earlier_bucket_created_at = bucket_created_at - timedelta(minutes=read_bucket_size)

    APIUsageBucket.objects.create(
        environment_id=environment_id,
        resource=Resource.FLAGS,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=bucket_created_at,
    )
    APIUsageBucket.objects.create(
        environment_id=99999,
        resource=Resource.FLAGS,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=earlier_bucket_created_at,
    )

    # When
    usage_data_list = get_usage_data_from_local_db(organisation, environment_id)

    # Then
    assert usage_data_list == [
        UsageData(
            day=bucket_created_at.date(),
            flags=10,
            traits=0,
            identities=0,
            environment_document=0,
            labels={},
        ),
    ]


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data_from_local_db__labels_filter__returns_expected(
    organisation: Organisation,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    environment_id = environment.id
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size

    bucket_created_at = now - timedelta(days=1)
    earlier_bucket_created_at = bucket_created_at - timedelta(minutes=read_bucket_size)

    APIUsageBucket.objects.create(
        environment_id=environment_id,
        resource=Resource.FLAGS,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=bucket_created_at,
        labels={
            "client_application_name": "test-app",
            "client_application_version": "1.0.0",
        },
    )
    APIUsageBucket.objects.create(
        environment_id=environment_id,
        resource=Resource.FLAGS,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=earlier_bucket_created_at,
        labels={"client_application_name": "test-app"},
    )
    APIUsageBucket.objects.create(
        environment_id=environment_id,
        resource=Resource.FLAGS,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=earlier_bucket_created_at,
        labels={"client_application_name": "another-test-app"},
    )

    # When
    usage_data_list = get_usage_data_from_local_db(
        organisation, labels_filter={"client_application_name": "test-app"}
    )

    # Then
    assert usage_data_list == [
        UsageData(
            day=bucket_created_at.date(),
            flags=10,
            traits=0,
            identities=0,
            environment_document=0,
            labels={"client_application_name": "test-app"},
        ),
        UsageData(
            day=earlier_bucket_created_at.date(),
            flags=10,
            traits=0,
            identities=0,
            environment_document=0,
            labels={
                "client_application_name": "test-app",
                "client_application_version": "1.0.0",
            },
        ),
    ]


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_total_events_count__multiple_buckets__returns_correct_total(  # type: ignore[no-untyped-def]
    organisation, environment, settings
):
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    environment_id = environment.id
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size

    # Given - some initial data
    for i in range(31):
        bucket_created_at = now - timedelta(days=i)
        for resource in Resource:
            APIUsageBucket.objects.create(
                environment_id=environment_id,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size,
                created_at=bucket_created_at,
            )

            # create another bucket after `read_bucket_size` minutes to make sure we have more than one bucket in day
            APIUsageBucket.objects.create(
                environment_id=environment_id,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size,
                created_at=bucket_created_at - timedelta(minutes=read_bucket_size),
            )
            # some data in different bucket
            APIUsageBucket.objects.create(
                environment_id=environment_id,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size - 1,
                created_at=now - timedelta(days=i),
            )
            # some data in different environment
            APIUsageBucket.objects.create(
                environment_id=999999,
                resource=resource,
                total_count=10,
                bucket_size=read_bucket_size,
                created_at=now - timedelta(days=i),
            )
    # When
    total_events_count = get_total_events_count(organisation)

    # Then
    assert total_events_count == 20 * len(Resource) * 30


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_feature_evaluation_data_from_local_db__multiple_buckets__returns_aggregated_daily_data(
    feature: Feature,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    environment_id = environment.id
    feature_name = feature.name
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size

    # Given - some initial data
    for i in range(31):
        bucket_created_at = now - timedelta(days=i)
        FeatureEvaluationBucket.objects.create(
            environment_id=environment_id,
            feature_name=feature_name,
            total_count=10,
            bucket_size=read_bucket_size,
            created_at=bucket_created_at,
        )
        # create another bucket after `read_bucket_size` minutes to make sure we have more than one bucket in day
        FeatureEvaluationBucket.objects.create(
            environment_id=environment_id,
            feature_name=feature_name,
            total_count=10,
            bucket_size=read_bucket_size,
            created_at=bucket_created_at - timedelta(minutes=read_bucket_size),
        )
        # some data in different bucket
        FeatureEvaluationBucket.objects.create(
            environment_id=environment_id,
            feature_name=feature_name,
            total_count=10,
            bucket_size=read_bucket_size - 1,
            created_at=bucket_created_at,
        )

        # some data in different environment
        FeatureEvaluationBucket.objects.create(
            environment_id=99999,
            feature_name=feature_name,
            total_count=10,
            bucket_size=read_bucket_size,
            created_at=now - timedelta(days=i),
        )

        # some data for different feature
        FeatureEvaluationBucket.objects.create(
            environment_id=environment_id,
            feature_name="some_other_feature",
            total_count=10,
            bucket_size=read_bucket_size,
            created_at=now - timedelta(days=i),
        )

    # When
    usage_data_list = get_feature_evaluation_data_from_local_db(feature, environment_id)

    # Then
    assert len(usage_data_list) == 30
    today = date.today()
    for i, data in enumerate(usage_data_list):
        assert data.count == 20
        assert data.day == today - timedelta(days=29 - i)


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
@pytest.mark.parametrize(
    "created_at, expected_days",
    [
        (datetime(2022, 12, 20, 23, 59, 59, 999999, tzinfo=UTC), []),
        (datetime(2022, 12, 21, 0, 0, tzinfo=UTC), [date(2022, 12, 21)]),
        (datetime(2023, 1, 19, 23, 59, 59, 999999, tzinfo=UTC), [date(2023, 1, 19)]),
        (datetime(2023, 1, 20, 0, 0, tzinfo=UTC), []),
    ],
)
def test_get_feature_evaluation_data_from_local_db__bucket_at_period_edge__included_by_day(
    feature: Feature,
    environment: Environment,
    created_at: datetime,
    expected_days: list[date],
) -> None:
    # Given
    FeatureEvaluationBucket.objects.create(
        environment_id=environment.id,
        feature_name=feature.name,
        total_count=10,
        bucket_size=ANALYTICS_READ_BUCKET_SIZE,
        created_at=created_at,
    )

    # When
    usage_data_list = get_feature_evaluation_data_from_local_db(
        feature, environment.id, period_days=30
    )

    # Then
    assert [data.day for data in usage_data_list] == expected_days


@pytest.mark.use_analytics_db
def test_get_feature_evaluation_data_from_local_db__labels_filter__returns_expected(
    feature: Feature,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    environment_id = environment.id
    feature_name = feature.name
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size

    bucket_created_at = now - timedelta(days=1)
    earlier_bucket_created_at = bucket_created_at - timedelta(minutes=read_bucket_size)

    FeatureEvaluationBucket.objects.create(
        environment_id=environment_id,
        feature_name=feature_name,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=bucket_created_at,
        labels={
            "client_application_name": "test-app",
            "client_application_version": "1.0.0",
        },
    )
    FeatureEvaluationBucket.objects.create(
        environment_id=environment_id,
        feature_name=feature_name,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=earlier_bucket_created_at,
        labels={"client_application_name": "test-app"},
    )
    FeatureEvaluationBucket.objects.create(
        environment_id=environment_id,
        feature_name=feature_name,
        total_count=10,
        bucket_size=read_bucket_size,
        created_at=earlier_bucket_created_at,
        labels={"client_application_name": "another-test-app"},
    )

    # When
    usage_data_list = get_feature_evaluation_data_from_local_db(
        feature,
        environment_id,
        labels_filter={"client_application_name": "test-app"},
    )

    # Then
    assert usage_data_list == [
        FeatureEvaluationData(
            day=earlier_bucket_created_at.date(),
            count=10,
            labels={"client_application_name": "test-app"},
        ),
        FeatureEvaluationData(
            day=bucket_created_at.date(),
            count=10,
            labels={
                "client_application_name": "test-app",
                "client_application_version": "1.0.0",
            },
        ),
    ]


def test_get_usage_data__postgres_not_configured__calls_influxdb(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = False
    settings.INFLUXDB_TOKEN = "test-token"
    mocked_get_usage_data_from_influxdb = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_influxdb", autospec=True
    )

    # When
    usage_data = get_usage_data(organisation)

    # Then
    assert usage_data == mocked_get_usage_data_from_influxdb.return_value
    mocked_get_usage_data_from_influxdb.assert_called_once_with(
        organisation_id=organisation.id,
        environment_id=None,
        project_id=None,
        date_start=None,
        date_stop=None,
        labels_filter=None,
        group_by=None,
    )


def test_get_usage_data__postgres_configured__calls_local_db(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocked_get_usage_data_from_local_db = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_local_db", autospec=True
    )

    # When
    usage_data = get_usage_data(organisation)

    # Then
    assert usage_data == mocked_get_usage_data_from_local_db.return_value
    mocked_get_usage_data_from_local_db.assert_called_once_with(
        organisation=organisation,
        environment_id=None,
        project_id=None,
        date_start=None,
        date_stop=None,
        labels_filter=None,
        group_by=None,
    )


def test_get_usage_data__no_analytics_configured__no_calls_expected(
    settings: SettingsWrapper,
    mocker: MockerFixture,
    organisation: Organisation,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = False
    settings.INFLUXDB_TOKEN = None

    mocked_get_usage_data_from_influxdb = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_influxdb",
        autospec=True,
    )
    mocked_get_usage_data_from_local_db = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_local_db",
        autospec=True,
    )

    # When
    result = get_usage_data(organisation)

    # Then
    assert result == []
    mocked_get_usage_data_from_influxdb.assert_not_called()
    mocked_get_usage_data_from_local_db.assert_not_called()


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_total_events_count__postgres_not_configured__calls_influx(  # type: ignore[no-untyped-def]
    mocker, settings, organisation
):
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = False
    mocked_get_events_for_organisation = mocker.patch(
        "app_analytics.analytics_db_service.get_events_for_organisation", autospec=True
    )

    # When
    total_events_count = get_total_events_count(organisation)

    # Then
    assert total_events_count == mocked_get_events_for_organisation.return_value
    mocked_get_events_for_organisation.assert_called_once_with(
        organisation.id,
        date_start=datetime(2022, 12, 20, 0, 0, tzinfo=UTC),
        date_stop=datetime(2023, 1, 19, 0, 0, tzinfo=UTC),
    )


def test_get_feature_evaluation_data__postgres_not_configured__calls_influxdb(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
    feature: Feature,
    environment: Environment,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = False
    settings.INFLUXDB_TOKEN = "test-token"
    mocked_get_feature_evaluation_data_from_influxdb = mocker.patch(
        "app_analytics.analytics_db_service.get_feature_evaluation_data_from_influxdb",
        autospec=True,
    )

    # When
    feature_evaluation_data = get_feature_evaluation_data(feature, environment.id)

    # Then
    assert (
        feature_evaluation_data
        == mocked_get_feature_evaluation_data_from_influxdb.return_value
    )
    mocked_get_feature_evaluation_data_from_influxdb.assert_called_once_with(
        feature_name=feature.name,
        environment_id=environment.id,
        period_days=30,
        labels_filter=None,
    )


def test_get_feature_evaluation_data__no_analytics_configured__no_calls_expected(
    settings: SettingsWrapper,
    mocker: MockerFixture,
    feature: Feature,
    environment: Environment,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = False
    settings.INFLUXDB_TOKEN = None

    mocked_get_feature_evaluation_data_from_influxdb = mocker.patch(
        "app_analytics.analytics_db_service.get_feature_evaluation_data_from_influxdb",
        autospec=True,
    )
    mocked_get_feature_evaluation_data_from_local_db = mocker.patch(
        "app_analytics.analytics_db_service.get_feature_evaluation_data_from_local_db",
        autospec=True,
    )

    # When
    result = get_feature_evaluation_data(feature, environment.id)

    # Then
    assert result == []
    mocked_get_feature_evaluation_data_from_influxdb.assert_not_called()
    mocked_get_feature_evaluation_data_from_local_db.assert_not_called()


def test_get_feature_evaluation_data__postgres_configured__calls_local_db(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    feature: Feature,
    environment: Environment,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocked_get_feature_evaluation_data_from_local_db = mocker.patch(
        "app_analytics.analytics_db_service.get_feature_evaluation_data_from_local_db",
        autospec=True,
    )

    # When
    feature_evaluation_data = get_feature_evaluation_data(feature, environment.id)

    # Then
    assert (
        feature_evaluation_data
        == mocked_get_feature_evaluation_data_from_local_db.return_value
    )
    mocked_get_feature_evaluation_data_from_local_db.assert_called_once_with(
        feature=feature,
        environment_id=environment.id,
        period_days=30,
        labels_filter=None,
    )


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
@pytest.mark.parametrize("period", [PREVIOUS_BILLING_PERIOD, CURRENT_BILLING_PERIOD])
def test_get_usage_data__no_billing_periods__raises_not_found(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
    period: PeriodType,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocked_get_usage_data_from_local_db = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_local_db", autospec=True
    )
    assert getattr(organisation, "subscription_information_cache", None) is None

    # When / Then
    with pytest.raises(NotFound) as e:
        get_usage_data(organisation, period=period)

    assert "No billing periods found for this organisation." in str(e)
    mocked_get_usage_data_from_local_db.assert_not_called()


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data__current_billing_period__passes_correct_date_range(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
    cache: OrganisationSubscriptionInformationCache,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocked_get_usage_data_from_local_db = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_local_db", autospec=True
    )

    assert getattr(organisation, "subscription_information_cache", None) == cache

    # When
    get_usage_data(organisation, period=CURRENT_BILLING_PERIOD)

    # Then
    mocked_get_usage_data_from_local_db.assert_called_once_with(
        organisation=organisation,
        environment_id=None,
        project_id=None,
        date_start=datetime(2022, 12, 30, 9, 9, 47, 325132, tzinfo=UTC),
        date_stop=datetime(2023, 1, 19, 9, 9, 47, 325132, tzinfo=UTC),
        labels_filter=None,
        group_by=None,
    )


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data__previous_billing_period__passes_correct_date_range(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
    cache: OrganisationSubscriptionInformationCache,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocked_get_usage_data_from_local_db = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_local_db", autospec=True
    )

    assert getattr(organisation, "subscription_information_cache", None) == cache

    # When
    get_usage_data(organisation, period=PREVIOUS_BILLING_PERIOD)

    # Then
    mocked_get_usage_data_from_local_db.assert_called_once_with(
        organisation=organisation,
        environment_id=None,
        project_id=None,
        date_start=datetime(2022, 11, 30, 9, 9, 47, 325132, tzinfo=UTC),
        date_stop=datetime(2022, 12, 30, 9, 9, 47, 325132, tzinfo=UTC),
        labels_filter=None,
        group_by=None,
    )


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_top_organisations_from_local_db__with_data__returns_correct_mapping(
    organisation: Organisation,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size
    date_start = now - timedelta(days=30)

    for i in range(3):
        APIUsageBucket.objects.create(
            environment_id=environment.id,
            resource=Resource.FLAGS,
            total_count=100,
            bucket_size=read_bucket_size,
            created_at=now - timedelta(days=i),
        )

    # When
    result = get_top_organisations_from_local_db(date_start)

    # Then
    assert result == {organisation.id: 300}


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_top_organisations_from_local_db__buckets_before_date_start__excluded(
    organisation: Organisation,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    now = timezone.now()
    read_bucket_size = 15
    settings.ANALYTICS_BUCKET_SIZE = read_bucket_size
    date_start = now - timedelta(days=7)

    # Bucket within range
    APIUsageBucket.objects.create(
        environment_id=environment.id,
        resource=Resource.FLAGS,
        total_count=50,
        bucket_size=read_bucket_size,
        created_at=now - timedelta(days=3),
    )
    # Bucket outside range (before date_start)
    APIUsageBucket.objects.create(
        environment_id=environment.id,
        resource=Resource.FLAGS,
        total_count=200,
        bucket_size=read_bucket_size,
        created_at=now - timedelta(days=10),
    )

    # When
    result = get_top_organisations_from_local_db(date_start)

    # Then
    assert result == {organisation.id: 50}


def test_get_top_organisations_from_local_db__saas_mode__raises_runtime_error(
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch(
        "app_analytics.analytics_db_service.is_saas",
        return_value=True,
    )

    # When / Then
    with pytest.raises(RuntimeError, match="Must not run in SaaS mode"):
        get_top_organisations_from_local_db(timezone.now() - timedelta(days=30))


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:00:00+00:00")
def test_get_usage_data_from_local_db_for_window__bucket_outside_window__excluded(
    organisation: Organisation,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    settings.ANALYTICS_BUCKET_SIZE = 15
    now = timezone.now()
    hour_start = now - timedelta(hours=1)

    # A bucket inside the window [08:00, 09:00) ...
    APIUsageBucket.objects.create(
        environment_id=environment.id,
        resource=Resource.FLAGS,
        total_count=5,
        bucket_size=15,
        created_at=hour_start + timedelta(minutes=30),
    )
    # ... and one earlier the same day, before the window, that the daily filter
    # would have included but the datetime window must exclude.
    APIUsageBucket.objects.create(
        environment_id=environment.id,
        resource=Resource.FLAGS,
        total_count=99,
        bucket_size=15,
        created_at=hour_start - timedelta(hours=1),
    )

    # When
    usage_data = get_usage_data_from_local_db_for_window(
        organisation,
        date_start=hour_start,
        date_stop=now,
    )

    # Then
    assert len(usage_data) == 1
    assert usage_data[0].flags == 5


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:00:00+00:00")
def test_get_usage_data_from_local_db_for_window__project_id_filter__scopes_to_project(
    organisation: Organisation,
    project: Project,
    project_two: Project,
    environment: Environment,
    project_two_environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    settings.ANALYTICS_BUCKET_SIZE = 15
    now = timezone.now()
    hour_start = now - timedelta(hours=1)
    for environment_id in [environment.id, project_two_environment.id]:
        APIUsageBucket.objects.create(
            environment_id=environment_id,
            resource=Resource.FLAGS,
            total_count=10,
            bucket_size=15,
            created_at=hour_start + timedelta(minutes=10),
        )

    # When
    usage_data = get_usage_data_from_local_db_for_window(
        organisation,
        date_start=hour_start,
        date_stop=now,
        project_id=project.id,
    )

    # Then
    assert len(usage_data) == 1
    assert usage_data[0].flags == 10


def test_get_usage_data_for_window__postgres_configured__calls_local_db_for_window(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    date_start = timezone.now() - timedelta(hours=1)
    date_stop = timezone.now()
    mocked_local_db_for_window = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_local_db_for_window",
        autospec=True,
    )

    # When
    usage_data = get_usage_data_for_window(organisation, date_start, date_stop)

    # Then
    assert usage_data == mocked_local_db_for_window.return_value
    mocked_local_db_for_window.assert_called_once_with(
        organisation,
        date_start=date_start,
        date_stop=date_stop,
        project_id=None,
    )


def test_get_usage_data_for_window__influxdb_configured__calls_influxdb(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    organisation: Organisation,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = False
    settings.INFLUXDB_TOKEN = "test-token"
    date_start = timezone.now() - timedelta(hours=1)
    date_stop = timezone.now()
    mocked_influxdb = mocker.patch(
        "app_analytics.analytics_db_service.get_usage_data_from_influxdb",
        autospec=True,
    )

    # When
    usage_data = get_usage_data_for_window(organisation, date_start, date_stop)

    # Then
    assert usage_data == mocked_influxdb.return_value
    mocked_influxdb.assert_called_once_with(
        organisation_id=organisation.id,
        project_id=None,
        date_start=date_start,
        date_stop=date_stop,
    )


def test_get_usage_data_for_window__no_analytics_configured__returns_empty(
    settings: SettingsWrapper,
    organisation: Organisation,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = False
    settings.INFLUXDB_TOKEN = None

    # When
    result = get_usage_data_for_window(
        organisation,
        timezone.now() - timedelta(hours=1),
        timezone.now(),
    )

    # Then
    assert result == []


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data_from_local_db__group_by_project__returns_row_per_project(
    organisation: Organisation,
    project: Project,
    project_two: Project,
    usage_buckets_per_environment: None,
) -> None:
    # Given
    today = date(2023, 1, 19)

    # When
    usage_data = get_usage_data_from_local_db(organisation, group_by="project")

    # Then
    assert usage_data == [
        UsageData(day=today, flags=20, identities=20, labels={}, project_id=project.id),
        UsageData(
            day=today, flags=10, identities=10, labels={}, project_id=project_two.id
        ),
    ]


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data_from_local_db__group_by_environment__returns_row_per_environment(
    organisation: Organisation,
    environment: Environment,
    environment_two: Environment,
    project_two_environment: Environment,
    usage_buckets_per_environment: None,
) -> None:
    # Given
    today = date(2023, 1, 19)

    # When
    usage_data = get_usage_data_from_local_db(organisation, group_by="environment")

    # Then
    assert usage_data == [
        UsageData(
            day=today,
            flags=10,
            identities=10,
            labels={},
            project_id=env.project_id,
            environment_id=env.id,
        )
        for env in sorted(
            [environment, environment_two, project_two_environment],
            key=lambda env: env.id,
        )
    ]


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data_from_local_db__group_by_project_with_labels__splits_rows_per_label(
    organisation: Organisation,
    project: Project,
    project_two: Project,
    environment: Environment,
    usage_buckets_per_environment: None,
) -> None:
    # Given
    today = date(2023, 1, 19)
    APIUsageBucket.objects.create(
        environment_id=environment.id,
        resource=Resource.FLAGS,
        total_count=5,
        bucket_size=ANALYTICS_READ_BUCKET_SIZE,
        created_at=timezone.now(),
        labels={"client_application_name": "test-app"},
    )

    # When
    usage_data = get_usage_data_from_local_db(organisation, group_by="project")

    # Then
    assert usage_data == [
        UsageData(day=today, flags=20, identities=20, labels={}, project_id=project.id),
        UsageData(
            day=today,
            flags=5,
            labels={"client_application_name": "test-app"},
            project_id=project.id,
        ),
        UsageData(
            day=today, flags=10, identities=10, labels={}, project_id=project_two.id
        ),
    ]


@pytest.mark.use_analytics_db
@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage_data_from_local_db__group_by_environment_with_project_id__returns_project_environments_only(
    organisation: Organisation,
    project_two: Project,
    project_two_environment: Environment,
    usage_buckets_per_environment: None,
) -> None:
    # Given
    today = date(2023, 1, 19)

    # When
    usage_data = get_usage_data_from_local_db(
        organisation, project_id=project_two.id, group_by="environment"
    )

    # Then
    assert usage_data == [
        UsageData(
            day=today,
            flags=10,
            identities=10,
            labels={},
            project_id=project_two.id,
            environment_id=project_two_environment.id,
        )
    ]
