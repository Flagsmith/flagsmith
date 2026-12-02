from datetime import timedelta
from typing import Any, Callable
from unittest.mock import MagicMock

import pytest
from django.db.models import Manager, Model
from django.utils import timezone
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture

from app_analytics.analytics_db_service import (
    get_feature_evaluation_data_from_local_db,
    get_top_organisations_from_local_db,
    get_total_events_count,
    get_usage_data_from_local_db,
    using_analytics_replica,
)
from app_analytics.constants import ANALYTICS_READ_BUCKET_SIZE
from app_analytics.models import APIUsageBucket, FeatureEvaluationBucket, Resource
from app_analytics.services import get_features_in_use
from environments.models import Environment
from features.models import Feature
from organisations.models import Organisation

pytestmark = pytest.mark.use_analytics_db


@pytest.fixture
def shared_analytics_database(settings: SettingsWrapper) -> None:
    """Analytics tables live in the main database, with no `analytics` alias"""
    settings.DATABASES = {
        alias: config
        for alias, config in settings.DATABASES.items()
        if alias != "analytics"
    }


@pytest.fixture
def using_database_replica_mock(mocker: MockerFixture) -> MagicMock:
    # Hand the manager back unchanged so that queries still run for real
    return mocker.patch(
        "app_analytics.analytics_db_service.using_database_replica",
        side_effect=lambda manager: manager,
    )


def test_using_analytics_replica__separate_analytics_database__returns_manager_unchanged(
    using_database_replica_mock: MagicMock,
) -> None:
    # Given
    manager = APIUsageBucket.objects

    # When
    result = using_analytics_replica(manager)

    # Then
    assert result is manager
    using_database_replica_mock.assert_not_called()


@pytest.mark.usefixtures("shared_analytics_database")
def test_using_analytics_replica__shared_main_database__returns_replica_manager(
    mocker: MockerFixture,
) -> None:
    # Given
    replica_manager = mocker.Mock()
    using_database_replica_mock = mocker.patch(
        "app_analytics.analytics_db_service.using_database_replica",
        return_value=replica_manager,
    )

    # When
    result = using_analytics_replica(APIUsageBucket.objects)

    # Then
    assert result is replica_manager
    using_database_replica_mock.assert_called_once_with(APIUsageBucket.objects)


def _get_usage_data(organisation: Organisation, **_: Any) -> Any:
    return get_usage_data_from_local_db(organisation)


def _get_top_organisations(**_: Any) -> Any:
    return get_top_organisations_from_local_db(timezone.now() - timedelta(days=30))


def _get_total_events_count(organisation: Organisation, **_: Any) -> Any:
    return get_total_events_count(organisation)


def _get_feature_evaluation_data(
    feature: Feature, environment: Environment, **_: Any
) -> Any:
    return get_feature_evaluation_data_from_local_db(feature, environment.id)


def _get_features_in_use(environment: Environment, **_: Any) -> Any:
    features_in_use = get_features_in_use(
        environment, timezone.now() - timedelta(days=1)
    )
    assert features_in_use is not None
    return list(features_in_use)


@pytest.mark.parametrize(
    "read_report, expected_manager, expected_result",
    [
        (_get_usage_data, APIUsageBucket.objects, "non-empty"),
        (_get_feature_evaluation_data, FeatureEvaluationBucket.objects, "non-empty"),
        (_get_features_in_use, FeatureEvaluationBucket.objects, "non-empty"),
    ],
)
@pytest.mark.usefixtures("shared_analytics_database")
def test_report_read__shared_main_database__reads_buckets_through_replica(
    environment: Environment,
    feature: Feature,
    organisation: Organisation,
    settings: SettingsWrapper,
    using_database_replica_mock: MagicMock,
    mocker: MockerFixture,
    read_report: Callable[..., Any],
    expected_manager: "Manager[Model]",
    expected_result: Any,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocker.patch("app_analytics.analytics_db_service.is_saas", return_value=False)
    APIUsageBucket.objects.create(
        environment_id=environment.id,
        resource=Resource.FLAGS,
        total_count=10,
        bucket_size=ANALYTICS_READ_BUCKET_SIZE,
        created_at=timezone.now() - timedelta(days=1),
    )
    FeatureEvaluationBucket.objects.create(
        environment_id=environment.id,
        feature_name=feature.name,
        total_count=10,
        bucket_size=ANALYTICS_READ_BUCKET_SIZE,
        created_at=timezone.now() - timedelta(hours=1),
    )

    # When
    result = read_report(
        organisation=organisation, environment=environment, feature=feature
    )

    # Then
    using_database_replica_mock.assert_any_call(expected_manager)
    if expected_result == "non-empty":
        assert result
    else:
        assert result == expected_result


@pytest.mark.parametrize(
    "read_usage, expected_result",
    [
        (_get_top_organisations, "non-empty"),
        (_get_total_events_count, 10),
    ],
)
@pytest.mark.usefixtures("shared_analytics_database")
def test_billing_usage_read__shared_main_database__reads_buckets_from_writer(
    environment: Environment,
    organisation: Organisation,
    settings: SettingsWrapper,
    using_database_replica_mock: MagicMock,
    mocker: MockerFixture,
    read_usage: Callable[..., Any],
    expected_result: Any,
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocker.patch("app_analytics.analytics_db_service.is_saas", return_value=False)
    APIUsageBucket.objects.create(
        environment_id=environment.id,
        resource=Resource.FLAGS,
        total_count=10,
        bucket_size=ANALYTICS_READ_BUCKET_SIZE,
        created_at=timezone.now() - timedelta(days=1),
    )

    # When
    result = read_usage(organisation=organisation)

    # Then
    assert APIUsageBucket.objects not in (
        call.args[0] for call in using_database_replica_mock.call_args_list
    )
    if expected_result == "non-empty":
        assert result
    else:
        assert result == expected_result


@pytest.mark.parametrize(
    "read_report",
    [
        _get_usage_data,
        _get_top_organisations,
        _get_total_events_count,
        _get_feature_evaluation_data,
        _get_features_in_use,
    ],
)
def test_report_read__separate_analytics_database__never_reads_buckets_from_main_replica(
    environment: Environment,
    feature: Feature,
    organisation: Organisation,
    settings: SettingsWrapper,
    using_database_replica_mock: MagicMock,
    mocker: MockerFixture,
    read_report: Callable[..., Any],
) -> None:
    # Given
    settings.USE_POSTGRES_FOR_ANALYTICS = True
    mocker.patch("app_analytics.analytics_db_service.is_saas", return_value=False)

    # When
    read_report(organisation=organisation, environment=environment, feature=feature)

    # Then
    bucket_managers = (APIUsageBucket.objects, FeatureEvaluationBucket.objects)
    assert not any(
        call.args[0] in bucket_managers
        for call in using_database_replica_mock.call_args_list
    )
