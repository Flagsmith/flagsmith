from __future__ import annotations

from datetime import date, datetime, timezone
from typing import TYPE_CHECKING

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from freezegun import freeze_time
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from environments.models import Environment
from experimentation.dataclasses import (
    MetricEventDay,
    MetricEventSDK,
    MetricEventStats,
    MetricEventTotals,
)
from experimentation.models import (
    ExpectedDirection,
    Experiment,
    ExperimentMetric,
    ExperimentStatus,
    Metric,
    MetricAggregation,
    MetricDirection,
    WarehouseConnection,
)
from experimentation.views import MetricViewSet
from experimentation.warehouses.exceptions import UnsupportedWarehouseOperation

if TYPE_CHECKING:
    from projects.models import Project

pytestmark = pytest.mark.django_db


def _list_url(environment: Environment) -> str:
    return reverse(
        "api-v1:environments:experiment_metrics:metrics-list",
        args=[environment.api_key],
    )


def _detail_url(environment: Environment, metric: Metric) -> str:
    return reverse(
        "api-v1:environments:experiment_metrics:metrics-detail",
        args=[environment.api_key, metric.id],
    )


def _numeric_payload(name: str = "Sessions per User") -> dict[str, object]:
    return {
        "name": name,
        "aggregation": "count",
        "definition": {"version": 1, "event": "session_started"},
    }


def _metric(environment: Environment, name: str) -> Metric:
    metric: Metric = Metric.objects.create(
        environment=environment,
        name=name,
        aggregation=MetricAggregation.COUNT,
        definition={"version": 1, "event": "purchase"},
    )
    return metric


def test_create_metric__admin__returns_201(
    admin_client_new: APIClient,
    environment: Environment,
    log: StructuredLogCapture,
    admin_client_new_user_context: dict[str, str],
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment), data=_numeric_payload(), format="json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data["name"] == "Sessions per User"
    metric = Metric.objects.get(id=data["id"])
    assert metric.environment_id == environment.id
    assert AuditLog.objects.filter(
        related_object_type=RelatedObjectType.METRIC.name,
        related_object_id=metric.id,
    ).exists()

    assert log.events == [
        {
            "level": "info",
            "event": "metric.created",
            "organisation__id": environment.project.organisation_id,
            "project__id": environment.project_id,
            "environment__id": environment.id,
            "environment__key": environment.api_key,
            "metric__id": metric.id,
            "metric__aggregation": "count",
            "http__request__method": "POST",
            "http__route": "/api/v1/environments/{environment_api_key}/experiment-metrics/",
            **admin_client_new_user_context,
        }
    ]


def test_create_metric__experimentation_not_deployed__returns_403(
    admin_client_new: APIClient,
    environment: Environment,
    settings: SettingsWrapper,
) -> None:
    # Given
    settings.EXPERIMENTATION_ENABLED = False

    # When
    response = admin_client_new.post(
        _list_url(environment), data=_numeric_payload(), format="json"
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_create_metric__staff_user__returns_403(
    staff_client: APIClient,
    environment: Environment,
) -> None:
    # Given / When
    response = staff_client.post(
        _list_url(environment), data=_numeric_payload(), format="json"
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.parametrize(
    ("aggregation", "event"),
    [
        ("mean", "session_ended"),
        ("occurrence", "activated"),
    ],
)
def test_create_metric__value_free_aggregation__returns_201(
    admin_client_new: APIClient,
    environment: Environment,
    aggregation: str,
    event: str,
) -> None:
    # Given
    payload = {
        "name": "Metric",
        "aggregation": aggregation,
        "definition": {"version": 1, "event": event},
    }

    # When
    response = admin_client_new.post(
        _list_url(environment), data=payload, format="json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED


@pytest.mark.parametrize(
    "definition",
    [
        pytest.param({"version": 1}, id="missing-event"),
        pytest.param({"event": "session_started"}, id="missing-version"),
        pytest.param(
            {"version": 99, "event": "session_started"}, id="unsupported-version"
        ),
        pytest.param("not-an-object", id="non-object"),
    ],
)
def test_create_metric__invalid_definition__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    definition: object,
    log: StructuredLogCapture,
    admin_client_new_user_context: dict[str, str],
) -> None:
    # Given
    payload = {"name": "Bad", "aggregation": "count", "definition": definition}

    # When
    response = admin_client_new.post(
        _list_url(environment), data=payload, format="json"
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "definition" in response.json()

    assert log.events == [
        {
            "level": "info",
            "event": "resource.create_failed",
            "organisation__id": environment.project.organisation_id,
            "project__id": environment.project_id,
            "environment__id": environment.id,
            "environment__key": environment.api_key,
            "resource__type": "metric",
            "reason": "invalid",
            "field": "definition",
            "http__request__method": "POST",
            "http__route": "/api/v1/environments/{environment_api_key}/experiment-metrics/",
            **admin_client_new_user_context,
        }
    ]


def test_create_metric__with_direction__persists_direction(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given
    payload = {
        **_numeric_payload("Time to Activation"),
        "direction": MetricDirection.DOWN,
    }

    # When
    response = admin_client_new.post(
        _list_url(environment), data=payload, format="json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data["direction"] == MetricDirection.DOWN
    metric = Metric.objects.get(id=data["id"])
    assert metric.direction == MetricDirection.DOWN


def test_create_metric__without_direction__defaults_to_increase(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment), data=_numeric_payload(), format="json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert response.json()["direction"] == MetricDirection.UP


def test_list_metrics__other_environment__excluded(
    admin_client_new: APIClient,
    environment: Environment,
    project: "Project",
) -> None:
    # Given
    other_env = Environment.objects.create(name="Other", project=project)
    _metric(environment, "mine")
    _metric(other_env, "theirs")

    # When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    names = [m["name"] for m in response.json()["results"]]
    assert names == ["mine"]


def test_list_metrics__search_query__filters_by_name(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given
    _metric(environment, "Checkout Conversion")
    _metric(environment, "Revenue per User")

    # When
    response = admin_client_new.get(_list_url(environment), {"q": "checkout"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    names = [m["name"] for m in response.json()["results"]]
    assert names == ["Checkout Conversion"]


def test_list_metrics__attached_experiments__included(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given
    metric = _metric(environment, "with-experiment")
    ExperimentMetric.objects.create(
        experiment=experiment,
        metric=metric,
        expected_direction=ExpectedDirection.INCREASE,
    )

    # When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    data = response.json()["results"][0]
    assert data["experiments"] == [
        {
            "id": experiment.id,
            "name": experiment.name,
            "status": experiment.status,
            "feature_name": experiment.feature.name,
            "started_at": None,
        }
    ]


@pytest.mark.parametrize(
    "soft_deleted_attachment",
    [
        pytest.param(False, id="unattached"),
        pytest.param(True, id="soft-deleted-attachment"),
    ],
)
def test_list_metrics__no_active_attachment__empty_experiments(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    soft_deleted_attachment: bool,
) -> None:
    # Given
    metric = _metric(environment, "no-experiments")
    if soft_deleted_attachment:
        ExperimentMetric.objects.create(
            experiment=experiment,
            metric=metric,
            expected_direction=ExpectedDirection.INCREASE,
        )
        experiment.delete()

    # When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["results"][0]["experiments"] == []


def test_list_metrics__multiple_attachments__no_n_plus_one(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given
    metric = _metric(environment, "first")
    ExperimentMetric.objects.create(
        experiment=experiment,
        metric=metric,
        expected_direction=ExpectedDirection.INCREASE,
    )
    admin_client_new.get(_list_url(environment))
    with CaptureQueriesContext(connection) as one_metric:
        admin_client_new.get(_list_url(environment))

    # When
    for index in range(3):
        extra = _metric(environment, f"extra-{index}")
        ExperimentMetric.objects.create(
            experiment=experiment,
            metric=extra,
            expected_direction=ExpectedDirection.INCREASE,
        )
    with CaptureQueriesContext(connection) as many_metrics:
        admin_client_new.get(_list_url(environment))

    # Then
    assert len(many_metrics) == len(one_metric)


def test_update_metric__patch__updates_and_audits(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given
    metric = _metric(environment, "before")

    # When
    no_op_response = admin_client_new.patch(
        _detail_url(environment, metric), data={"name": "before"}, format="json"
    )
    response = admin_client_new.patch(
        _detail_url(environment, metric),
        data={"name": "after", "description": "new desc"},
        format="json",
    )

    # Then
    assert no_op_response.status_code == status.HTTP_200_OK
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["name"] == "after"
    metric.refresh_from_db()
    assert metric.name == "after"
    assert metric.description == "new desc"
    assert (
        AuditLog.objects.filter(
            related_object_type=RelatedObjectType.METRIC.name,
            related_object_id=metric.id,
            log__contains="updated",
        ).count()
        == 1
    )


def test_update_metric__invalid_definition__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given
    metric = _metric(environment, "before")

    # When
    response = admin_client_new.patch(
        _detail_url(environment, metric),
        data={"definition": {"version": 99, "event": "x"}},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "definition" in response.json()


def test_update_metric__staff_user__returns_403(
    staff_client: APIClient,
    environment: Environment,
) -> None:
    # Given
    metric = _metric(environment, "before")

    # When
    response = staff_client.patch(
        _detail_url(environment, metric), data={"name": "after"}, format="json"
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.parametrize(
    "experiment_status",
    [
        ExperimentStatus.CREATED,
        ExperimentStatus.RUNNING,
        ExperimentStatus.PAUSED,
    ],
)
def test_delete_metric__attached_to_active_experiment__returns_409(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    experiment_status: str,
) -> None:
    # Given
    experiment.status = experiment_status
    experiment.save()
    metric = _metric(environment, "attached")
    ExperimentMetric.objects.create(
        experiment=experiment,
        metric=metric,
        expected_direction=ExpectedDirection.INCREASE,
    )

    # When
    response = admin_client_new.delete(_detail_url(environment, metric))

    # Then
    assert response.status_code == status.HTTP_409_CONFLICT
    assert Metric.objects.filter(name="attached").exists()


@pytest.mark.parametrize(
    "attachment",
    [
        pytest.param("none", id="unattached"),
        pytest.param("completed", id="completed-experiment"),
        pytest.param("soft-deleted", id="soft-deleted-experiment"),
    ],
)
def test_delete_metric__no_active_attachment__returns_204(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    attachment: str,
) -> None:
    # Given
    metric = _metric(environment, "deletable")
    if attachment == "completed":
        experiment.status = ExperimentStatus.COMPLETED
        experiment.save()
    if attachment in ("completed", "soft-deleted"):
        ExperimentMetric.objects.create(
            experiment=experiment,
            metric=metric,
            expected_direction=ExpectedDirection.INCREASE,
        )
    if attachment == "soft-deleted":
        experiment.delete()

    # When
    response = admin_client_new.delete(_detail_url(environment, metric))

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not Metric.objects.filter(name="deletable").exists()


def test_list_metrics__unknown_environment__returns_403(
    admin_client_new: APIClient,
) -> None:
    # Given
    url = reverse(
        "api-v1:environments:experiment_metrics:metrics-list",
        args=["does-not-exist"],
    )

    # When
    response = admin_client_new.get(url)

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


@freeze_time("2026-12-18T10:42:00Z")
@pytest.mark.parametrize(
    "query, expected_window_start, expected_refresh",
    [
        ("", datetime(2026, 11, 19, tzinfo=timezone.utc), False),
        ("?days=7&refresh=true", datetime(2026, 12, 12, tzinfo=timezone.utc), True),
    ],
    ids=["defaults", "7-days-refreshed"],
)
def test_metric_stats__warehouse_reachable__returns_stats(
    admin_client_new: APIClient,
    environment: Environment,
    metric: Metric,
    warehouse_connection: WarehouseConnection,
    mocker: MockerFixture,
    query: str,
    expected_window_start: datetime,
    expected_refresh: bool,
) -> None:
    # Given
    get_warehouse = mocker.patch("experimentation.services.get_warehouse")
    get_warehouse.return_value.get_metric_event_stats.return_value = MetricEventStats(
        as_of=datetime(2026, 12, 18, 10, 42, tzinfo=timezone.utc),
        totals=MetricEventTotals(
            events=3,
            identified_events=2,
            unique_identities=1,
            last_event_at=datetime(2026, 12, 18, 10, 39, 12, tzinfo=timezone.utc),
        ),
        daily=[MetricEventDay(date(2026, 12, 18), 3, 2, 1, 61.5, 30.75)],
        sdks=[MetricEventSDK("js", "10.1.0", 3)],
    )

    # When
    response = admin_client_new.get(
        f"/api/v1/environments/{environment.api_key}/experiment-metrics/{metric.id}/stats/{query}"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "window_start": expected_window_start.date().isoformat(),
        "window_end": "2026-12-18",
        "as_of": "2026-12-18T10:42:00Z",
        "totals": {
            "events": 3,
            "identified_events": 2,
            "unique_identities": 1,
            "last_event_at": "2026-12-18T10:39:12Z",
        },
        "daily": [
            {
                "day": "2026-12-18",
                "events": 3,
                "identified_events": 2,
                "unique_identities": 1,
                "value_sum": 61.5,
                "value_mean": 30.75,
            }
        ],
        "sdks": [{"sdk_language": "js", "sdk_version": "10.1.0", "events": 3}],
    }
    get_warehouse.return_value.get_metric_event_stats.assert_called_once_with(
        warehouse_connection,
        environment_key=environment.api_key,
        event="session_started",
        window_start=expected_window_start,
        window_end=datetime(2026, 12, 19, tzinfo=timezone.utc),
        refresh=expected_refresh,
    )


@pytest.mark.parametrize("days", ["14", "abc"])
def test_metric_stats__invalid_days__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    metric: Metric,
    warehouse_connection: WarehouseConnection,
    days: str,
) -> None:
    # Given / When
    response = admin_client_new.get(
        f"/api/v1/environments/{environment.api_key}/experiment-metrics/{metric.id}/stats/?days={days}"
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == {"days": [f'"{days}" is not a valid choice.']}


def test_metric_stats__metric_in_other_environment__returns_404(
    admin_client_new: APIClient,
    environment: Environment,
    project: "Project",
) -> None:
    # Given
    other_environment = Environment.objects.create(name="Other", project=project)
    other_metric = _metric(other_environment, "theirs")

    # When
    response = admin_client_new.get(
        f"/api/v1/environments/{environment.api_key}/experiment-metrics/{other_metric.id}/stats/"
    )

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.parametrize(
    "has_connection, warehouse_read, expected_status, expected_body",
    [
        (
            False,
            None,
            status.HTTP_409_CONFLICT,
            {
                "detail": "This environment has no warehouse connection.",
                "code": "no_warehouse_connection",
            },
        ),
        (
            True,
            UnsupportedWarehouseOperation(),
            status.HTTP_409_CONFLICT,
            {
                "detail": "Metric stats are not supported for this warehouse type.",
                "code": "unsupported_warehouse",
            },
        ),
        (
            True,
            None,
            status.HTTP_503_SERVICE_UNAVAILABLE,
            {
                "detail": "The warehouse is currently unreachable.",
                "code": "warehouse_unavailable",
            },
        ),
    ],
    ids=["no-connection", "unsupported-warehouse", "warehouse-unavailable"],
)
def test_metric_stats__warehouse_unreadable__returns_error_code(
    admin_client_new: APIClient,
    environment: Environment,
    metric: Metric,
    mocker: MockerFixture,
    request: pytest.FixtureRequest,
    has_connection: bool,
    warehouse_read: Exception | None,
    expected_status: int,
    expected_body: dict[str, str],
) -> None:
    # Given
    if has_connection:
        request.getfixturevalue("warehouse_connection")
    get_warehouse = mocker.patch("experimentation.services.get_warehouse")
    get_warehouse.return_value.get_metric_event_stats.side_effect = [warehouse_read]

    # When
    response = admin_client_new.get(
        f"/api/v1/environments/{environment.api_key}/experiment-metrics/{metric.id}/stats/"
    )

    # Then
    assert response.status_code == expected_status
    assert response.json() == expected_body


@pytest.mark.parametrize(
    "action, expected_scope",
    [("stats", "warehouse_connection_read"), ("list", None)],
)
def test_get_throttles__metric_action__scopes_only_stats(
    action: str,
    expected_scope: str | None,
) -> None:
    # Given
    view = MetricViewSet()
    view.action = action

    # When
    throttles = view.get_throttles()

    # Then
    assert any(isinstance(t, ScopedRateThrottle) for t in throttles) is (
        expected_scope is not None
    )
    assert getattr(view, "throttle_scope", None) == expected_scope
