from __future__ import annotations

from datetime import datetime, timedelta
from datetime import timezone as dt_timezone
from typing import TYPE_CHECKING, Protocol

import pytest
from django.db import IntegrityError, connection
from django.db.models import Q
from django.urls import reverse
from django.utils import timezone
from freezegun import freeze_time
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from rest_framework import status
from rest_framework.test import APIClient

from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from environments.models import Environment
from experimentation.constants import (
    EXPOSURES_REFRESH_MIN_INTERVAL,
    MAX_AUDIENCE_SEGMENTS,
    RESULTS_REFRESH_MIN_INTERVAL,
)
from experimentation.models import (
    ExpectedDirection,
    Experiment,
    ExperimentExposures,
    ExperimentMetric,
    ExperimentResults,
    ExperimentStatus,
    Metric,
)
from experimentation.serializers import ExperimentFeatureSerializer
from experimentation.services import apply_experiment_rollout
from features.feature_types import MULTIVARIATE
from features.models import Feature, FeatureState
from features.multivariate.models import (
    MultivariateFeatureOption,
    MultivariateFeatureStateValue,
)
from segments.models import Condition, Segment
from tests.unit.experimentation.conftest import RolloutSpecFactory

if TYPE_CHECKING:
    from projects.models import Project

pytestmark = pytest.mark.django_db


def _rollout(feature: Feature) -> dict[str, object]:
    return {
        "enabled": True,
        "rollout_percentage": 100,
        "feature_state_value": {"type": "string", "value": "control"},
        "multivariate_feature_state_values": [
            {"multivariate_feature_option": option.id, "percentage_allocation": 0}
            for option in feature.multivariate_options.all()
        ],
    }


def _list_url(environment: Environment) -> str:
    return reverse(
        "api-v1:environments:experiments:experiments-list",
        args=[environment.api_key],
    )


def _detail_url(environment: Environment, experiment: Experiment) -> str:
    return reverse(
        "api-v1:environments:experiments:experiments-detail",
        args=[environment.api_key, experiment.id],
    )


def _action_url(environment: Environment, experiment: Experiment, action: str) -> str:
    return reverse(
        f"api-v1:environments:experiments:experiments-{action}",
        args=[environment.api_key, experiment.id],
    )


def test_post__valid_multivariate_feature__returns_201(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "My experiment",
            "hypothesis": "It will work",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data["feature"] == multivariate_feature.id
    assert data["name"] == "My experiment"
    assert data["status"] == "created"
    assert data["started_at"] is None
    assert data["ended_at"] is None


def test_post__no_experiment_rollout__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "No rollout",
            "hypothesis": "h",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == {"experiment_rollout": ["This field is required."]}
    assert not Experiment.objects.filter(name="No rollout").exists()


def test_post__non_multivariate_feature__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    feature: Feature,
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": feature.id,
            "experiment_rollout": _rollout(feature),
            "name": "Bad experiment",
            "hypothesis": "Nope",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_post__feature_from_different_project__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    organisation_one_project_one: Project,
) -> None:
    # Given
    other_feature = Feature.objects.create(
        project=organisation_one_project_one,
        name="other_mv_feature",
        type=MULTIVARIATE,
        initial_value="control",
    )

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": other_feature.id,
            "experiment_rollout": _rollout(other_feature),
            "name": "Wrong project",
            "hypothesis": "Nope",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_post__active_experiment_exists__returns_409(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_feature: Feature,
    log: StructuredLogCapture,
    admin_client_new_user_context: dict[str, str],
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "Duplicate",
            "hypothesis": "Should fail",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_409_CONFLICT

    assert log.events == [
        {
            "level": "info",
            "event": "resource.create_failed",
            "organisation__id": environment.project.organisation_id,
            "project__id": environment.project_id,
            "environment__id": environment.id,
            "environment__key": environment.api_key,
            "resource__type": "experiment",
            "reason": "active_experiment_exists",
            "field": "feature",
            "http__request__method": "POST",
            "http__route": "/api/v1/environments/{environment_api_key}/experiments/",
            **admin_client_new_user_context,
        }
    ]


def test_post__completed_experiment_exists__returns_201(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_feature: Feature,
) -> None:
    # Given
    experiment.status = ExperimentStatus.COMPLETED
    experiment.save()

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "New experiment",
            "hypothesis": "Should work",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED


def test_post__staff_user__returns_403(
    staff_client: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
) -> None:
    # Given / When
    response = staff_client.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "No access",
            "hypothesis": "Nope",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_post__experimentation_not_deployed__returns_403(
    admin_client_new: APIClient,
    settings: SettingsWrapper,
    environment: Environment,
    multivariate_feature: Feature,
) -> None:
    # Given
    settings.EXPERIMENTATION_ENABLED = False

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "No access",
            "hypothesis": "Nope",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_post__nonexistent_environment__returns_403(
    admin_client_new: APIClient,
) -> None:
    # Given
    url = reverse(
        "api-v1:environments:experiments:experiments-list",
        args=["bad_api_key"],
    )

    # When
    response = admin_client_new.post(
        url,
        data={
            "feature": 999,
            "name": "Bad env",
            "hypothesis": "Nope",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_list__with_experiments__returns_all(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    results = response.json()["results"]
    assert len(results) == 1
    assert results[0]["id"] == experiment.id


def test_get_list__with_experiments__returns_nested_feature(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_feature: Feature,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    results = response.json()["results"]
    assert len(results) == 1
    feature_data = results[0]["feature"]
    assert isinstance(feature_data, dict)
    assert feature_data["id"] == multivariate_feature.id
    assert feature_data["name"] == multivariate_feature.name
    assert feature_data["type"] == "MULTIVARIATE"
    assert feature_data["initial_value"] == "control"
    assert len(feature_data["multivariate_options"]) == 3


def test_get_detail__exists__returns_nested_feature(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_feature: Feature,
) -> None:
    # Given / When
    response = admin_client_new.get(_detail_url(environment, experiment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    feature_data = response.json()["feature"]
    assert isinstance(feature_data, dict)
    assert feature_data["id"] == multivariate_feature.id
    assert feature_data["name"] == multivariate_feature.name


def test_get_list__empty__returns_200(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["results"] == []


@pytest.mark.parametrize(
    "filter_status, expected_count",
    [
        ("created", 1),
        ("running", 0),
        ("paused", 0),
        ("completed", 0),
    ],
)
def test_get_list__filter_by_status__returns_filtered(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    filter_status: str,
    expected_count: int,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment), {"status": filter_status})

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()["results"]) == expected_count


def test_get_list__search_by_experiment_name__returns_matching(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment), {"q": experiment.name[:4]})

    # Then
    assert response.status_code == status.HTTP_200_OK
    results = response.json()["results"]
    assert len(results) == 1
    assert results[0]["id"] == experiment.id


def test_get_list__search_by_feature_name__returns_matching(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_feature: Feature,
) -> None:
    # Given / When
    response = admin_client_new.get(
        _list_url(environment), {"q": multivariate_feature.name}
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    results = response.json()["results"]
    assert len(results) == 1
    assert results[0]["id"] == experiment.id


def test_get_list__search_no_match__returns_empty(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment), {"q": "nonexistent"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()["results"]) == 0


def test_get_list__with_experiments__returns_status_counts(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_feature: Feature,
    project: Project,
) -> None:
    # Given
    second_feature = Feature.objects.create(
        project=project,
        name="second_mv_feature",
        type=MULTIVARIATE,
        initial_value="control",
    )
    running_experiment = Experiment.objects.create(
        environment=environment,
        feature=second_feature,
        name="Running experiment",
        hypothesis="Test",
        status=ExperimentStatus.RUNNING,
    )

    # When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert data["status_counts"] == {
        "created": 1,
        "running": 1,
        "paused": 0,
        "completed": 0,
    }
    assert len(data["results"]) == 2

    # Clean up
    running_experiment.delete()


def test_get_list__filtered__status_counts_reflect_all(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment), {"status": "running"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert len(data["results"]) == 0
    assert data["status_counts"]["created"] == 1
    assert data["status_counts"]["running"] == 0


def test_get_list__searched__status_counts_reflect_search(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment), {"q": "nonexistent"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    data = response.json()
    assert len(data["results"]) == 0
    assert data["status_counts"]["created"] == 0
    assert data["status_counts"]["running"] == 0


def test_get_detail__exists__returns_200(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_detail_url(environment, experiment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["id"] == experiment.id


@pytest.mark.parametrize(
    "field, value",
    [
        ("name", "Updated name"),
        ("hypothesis", "Updated hypothesis"),
    ],
)
def test_patch__update_field__returns_200(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    field: str,
    value: str,
) -> None:
    # Given / When
    response = admin_client_new.patch(
        _detail_url(environment, experiment),
        data={field: value},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()[field] == value


def test_patch__change_feature__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    project: Project,
) -> None:
    # Given
    other_feature = Feature.objects.create(
        project=project,
        name="other_mv_feature",
        type=MULTIVARIATE,
        initial_value="control",
    )

    # When
    response = admin_client_new.patch(
        _detail_url(environment, experiment),
        data={"feature": other_feature.id},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_openapi_schema__update_experiment__exposed_to_mcp_as_patch(
    api_client: APIClient,
) -> None:
    # Given
    path = "/api/v1/environments/{environment_api_key}/experiments/{experiment_id}/"

    # When
    response = api_client.get("/api/v1/swagger.json", HTTP_ACCEPT="application/json")

    # Then
    assert response.status_code == status.HTTP_200_OK
    operations = response.json()["paths"][path]
    assert operations["patch"]["operationId"] == "update_experiment"
    assert operations["patch"]["tags"] == ["mcp"]
    assert "mcp" not in operations["put"]["tags"]


@pytest.mark.parametrize(
    "from_status, action_name, expected_status_code",
    [
        (ExperimentStatus.CREATED, "start", 200),
        (ExperimentStatus.RUNNING, "pause", 200),
        (ExperimentStatus.RUNNING, "complete", 200),
        (ExperimentStatus.PAUSED, "start", 200),
        (ExperimentStatus.PAUSED, "complete", 200),
        (ExperimentStatus.CREATED, "pause", 400),
        (ExperimentStatus.CREATED, "complete", 400),
        (ExperimentStatus.COMPLETED, "start", 400),
        (ExperimentStatus.COMPLETED, "pause", 400),
        (ExperimentStatus.RUNNING, "start", 400),
    ],
)
def test_action__status_transition__returns_expected(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    from_status: str,
    action_name: str,
    expected_status_code: int,
) -> None:
    # Given
    experiment.status = from_status
    experiment.save()

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, action_name),
        data={"rollout_decision": "control"},
        format="json",
    )

    # Then
    assert response.status_code == expected_status_code


def test_action__start__sets_started_at(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.post(_action_url(environment, experiment, "start"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["started_at"] is not None


def test_action__start_database_without_locking_limit__returns_200(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch.object(
        connection.features, "supports_select_for_update_with_limit", False
    )

    # When
    response = admin_client_new.post(_action_url(environment, experiment, "start"))

    # Then
    assert response.status_code == status.HTTP_200_OK


def test_action__start__enables_disabled_rollout(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given an experiment whose rollout override is disabled
    option_a, option_b, option_c = multivariate_options
    admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data={
            "enabled": False,
            "rollout_percentage": 20,
            "feature_state_value": {"type": "string", "value": "control"},
            "multivariate_feature_state_values": [
                {
                    "multivariate_feature_option": option_a.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_b.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_c.id,
                    "percentage_allocation": 0.0,
                },
            ],
        },
        format="json",
    )

    # When the experiment is started
    response = admin_client_new.post(
        _action_url(environment, experiment_with_rollout, "start")
    )

    # Then the rollout override is enabled
    assert response.status_code == status.HTTP_200_OK
    detail = admin_client_new.get(_detail_url(environment, experiment_with_rollout))
    assert detail.json()["experiment_rollout"]["enabled"] is True


def test_action_start__superseded_predecessor__enables_rollout(
    admin_client_new: APIClient,
    environment_v2_versioning: Environment,
    multivariate_feature: Feature,
    rollout_spec: RolloutSpecFactory,
) -> None:
    # Given
    environment = environment_v2_versioning
    predecessor = Experiment.objects.create(
        environment=environment, feature=multivariate_feature, name="Old"
    )
    apply_experiment_rollout(predecessor, rollout_spec())
    Experiment.objects.filter(pk=predecessor.pk).update(
        status=ExperimentStatus.COMPLETED
    )
    experiment = Experiment.objects.create(
        environment=environment, feature=multivariate_feature, name="New"
    )
    apply_experiment_rollout(experiment, rollout_spec(enabled=False))

    # When
    response = admin_client_new.post(_action_url(environment, experiment, "start"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    new_detail = admin_client_new.get(_detail_url(environment, experiment)).json()
    assert new_detail["experiment_rollout"]["enabled"] is True
    old_detail = admin_client_new.get(_detail_url(environment, predecessor)).json()
    assert old_detail["experiment_rollout"] is None


def test_action__start_rollout_enable_fails__rolls_back_transition(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given enabling the rollout will fail while starting
    mocker.patch(
        "experimentation.views.enable_experiment_rollout",
        side_effect=RuntimeError("boom"),
    )

    # When
    with pytest.raises(RuntimeError):
        admin_client_new.post(_action_url(environment, experiment, "start"))

    # Then the status transition is rolled back
    experiment.refresh_from_db()
    assert experiment.status == ExperimentStatus.CREATED
    assert experiment.started_at is None


def test_action__complete__returns_ended_at_and_rollout_decision(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    experiment.status = ExperimentStatus.RUNNING
    experiment.save()
    variant_id = multivariate_options[0].id

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "complete"),
        data={"rollout_decision": "variant", "rollout_variant": variant_id},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["ended_at"] is not None
    assert response.json()["rollout_decision"] == "variant"
    assert response.json()["rollout_variant"] == variant_id


@pytest.mark.parametrize(
    "rollout_decision, variant_owner",
    [
        pytest.param("variant", None, id="variant-without-id"),
        pytest.param("control", "own", id="control-with-variant-id"),
        pytest.param("variant", "other", id="variant-of-other-feature"),
    ],
)
def test_action__complete_invalid_rollout_decision__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_options: list[MultivariateFeatureOption],
    feature: Feature,
    rollout_decision: str,
    variant_owner: str | None,
) -> None:
    # Given
    experiment.status = ExperimentStatus.RUNNING
    experiment.save()
    variant_ids = {
        None: None,
        "own": multivariate_options[0].id,
        "other": MultivariateFeatureOption.objects.create(
            feature=feature, type="unicode", string_value="other"
        ).id,
    }
    data: dict[str, object] = {"rollout_decision": rollout_decision}
    if variant_id := variant_ids[variant_owner]:
        data["rollout_variant"] = variant_id

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "complete"),
        data=data,
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert list(response.json()) == ["rollout_variant"]


def test_exposures__computed_row__returns_row(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given a previously computed exposures row
    payload = {
        "excluded_identities": 4,
        "timeseries": {
            "granularity": "day",
            "points": [
                {
                    "bucket": "2026-06-01T00:00:00+00:00",
                    "new_identities": {"control": 310, "variant_a": 295},
                }
            ],
        },
    }
    ExperimentExposures.objects.create(
        experiment=experiment,
        as_of=datetime(2026, 6, 11, 12, tzinfo=dt_timezone.utc),
        payload=payload,
    )

    # When
    response = admin_client_new.get(_action_url(environment, experiment, "exposures"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "exposures": {
            "as_of": "2026-06-11T12:00:00Z",
            "last_error_at": None,
            "refresh_requested_at": None,
            "payload": payload,
            "is_final": False,
        }
    }


def test_exposures__never_computed__returns_null(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_action_url(environment, experiment, "exposures"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {"exposures": None}


def test_exposures__failed_refresh__returns_error_marker_with_last_payload(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given a row whose last refresh failed after an earlier success
    payload = {
        "excluded_identities": 0,
        "timeseries": {"granularity": "hour", "points": []},
    }
    ExperimentExposures.objects.create(
        experiment=experiment,
        as_of=datetime(2026, 6, 11, 11, tzinfo=dt_timezone.utc),
        payload=payload,
        last_error_at=datetime(2026, 6, 11, 12, tzinfo=dt_timezone.utc),
    )

    # When
    response = admin_client_new.get(_action_url(environment, experiment, "exposures"))

    # Then the stale data and the error marker are both surfaced
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "exposures": {
            "as_of": "2026-06-11T11:00:00Z",
            "last_error_at": "2026-06-11T12:00:00Z",
            "refresh_requested_at": None,
            "payload": payload,
            "is_final": False,
        }
    }


def test_exposures__experimentation_not_deployed__returns_403(
    admin_client_new: APIClient,
    settings: SettingsWrapper,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given
    settings.EXPERIMENTATION_ENABLED = False

    # When
    response = admin_client_new.get(_action_url(environment, experiment, "exposures"))

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_exposures__staff_user__returns_403(
    staff_client: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = staff_client.get(_action_url(environment, experiment, "exposures"))

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_refresh_exposures__started_experiment__enqueues_compute(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given
    experiment.status = ExperimentStatus.RUNNING
    experiment.started_at = datetime(2026, 6, 10, tzinfo=dt_timezone.utc)
    experiment.save()
    mock_compute = mocker.patch("experimentation.views.compute_experiment_exposures")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-exposures")
    )

    # Then
    assert response.status_code == status.HTTP_202_ACCEPTED
    mock_compute.delay.assert_called_once_with(
        kwargs={"experiment_id": experiment.id},
    )
    exposures = ExperimentExposures.objects.get(experiment=experiment)
    assert exposures.refresh_requested_at is not None


@freeze_time("2026-06-11T12:00:00Z")
def test_refresh_exposures__requested_recently__returns_429_with_retry_after(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a refresh was requested a minute ago
    experiment.status = ExperimentStatus.RUNNING
    experiment.started_at = datetime(2026, 6, 10, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentExposures.objects.create(
        experiment=experiment,
        refresh_requested_at=timezone.now() - timedelta(minutes=1),
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_exposures")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-exposures")
    )

    # Then the client is told when to retry
    assert response.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert response.headers["Retry-After"] == "240"
    mock_compute.delay.assert_not_called()


def test_refresh_exposures__last_request_beyond_interval__enqueues_compute(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given the last refresh request is older than the minimum interval
    experiment.status = ExperimentStatus.RUNNING
    experiment.started_at = datetime(2026, 6, 10, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentExposures.objects.create(
        experiment=experiment,
        refresh_requested_at=timezone.now() - EXPOSURES_REFRESH_MIN_INTERVAL,
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_exposures")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-exposures")
    )

    # Then
    assert response.status_code == status.HTTP_202_ACCEPTED
    mock_compute.delay.assert_called_once()


def test_refresh_exposures__completed_with_final_row__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a completed experiment whose row already covers the full window
    experiment.status = ExperimentStatus.COMPLETED
    experiment.started_at = datetime(2026, 6, 1, tzinfo=dt_timezone.utc)
    experiment.ended_at = datetime(2026, 6, 8, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentExposures.objects.create(
        experiment=experiment,
        as_of=experiment.ended_at,
        payload={"excluded_identities": 0},
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_exposures")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-exposures")
    )

    # Then the final data cannot be recomputed away (events expire in the
    # warehouse after 90 days)
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    mock_compute.delay.assert_not_called()


def test_refresh_exposures__completed_with_stale_row__enqueues_compute(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a completed experiment last computed before it ended
    experiment.status = ExperimentStatus.COMPLETED
    experiment.started_at = datetime(2026, 6, 1, tzinfo=dt_timezone.utc)
    experiment.ended_at = datetime(2026, 6, 8, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentExposures.objects.create(
        experiment=experiment,
        as_of=datetime(2026, 6, 7, tzinfo=dt_timezone.utc),
        payload={"excluded_identities": 0},
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_exposures")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-exposures")
    )

    # Then the finalising refresh is allowed
    assert response.status_code == status.HTTP_202_ACCEPTED
    mock_compute.delay.assert_called_once()


def test_refresh_exposures__not_started_experiment__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a created experiment that has never started
    mock_compute = mocker.patch("experimentation.views.compute_experiment_exposures")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-exposures")
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    mock_compute.delay.assert_not_called()


def test_refresh_exposures__staff_user__returns_403(
    staff_client: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = staff_client.post(
        _action_url(environment, experiment, "refresh-exposures")
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_delete__exists__returns_204_and_soft_deletes(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.delete(_detail_url(environment, experiment))

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not Experiment.objects.filter(id=experiment.id).exists()
    assert Experiment.objects.all_with_deleted().filter(id=experiment.id).exists()


def test_delete__live_rollout_override__removes_override_and_keeps_segment(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
) -> None:
    # Given
    rollout_segment_id = experiment_with_rollout.rollout_segment_id

    # When
    response = admin_client_new.delete(
        _detail_url(environment, experiment_with_rollout)
    )

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not FeatureState.objects.get_live_feature_states(
        environment=environment,
        additional_filters=Q(feature_segment__segment_id=rollout_segment_id),
        feature_id=experiment_with_rollout.feature_id,
    ).exists()
    assert Segment.objects.filter(id=rollout_segment_id).exists()


def test_post__valid_create__creates_audit_log(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
) -> None:
    # Given / When
    admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "Audit test",
            "hypothesis": "Check audit",
        },
        format="json",
    )

    # Then
    assert AuditLog.objects.filter(
        related_object_type=RelatedObjectType.EXPERIMENT.name,
        log__contains="created",
    ).exists()


def test_patch__valid_update__creates_audit_log(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    admin_client_new.patch(
        _detail_url(environment, experiment),
        data={"name": "Renamed"},
        format="json",
    )

    # Then
    audit = AuditLog.objects.filter(
        related_object_type=RelatedObjectType.EXPERIMENT.name
    ).last()
    assert audit is not None
    assert "updated" in audit.log


def test_action__start__creates_audit_log(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    admin_client_new.post(_action_url(environment, experiment, "start"))

    # Then
    audit = AuditLog.objects.filter(
        related_object_type=RelatedObjectType.EXPERIMENT.name
    ).last()
    assert audit is not None
    assert "running" in audit.log


def test_delete__valid_delete__creates_audit_log(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    admin_client_new.delete(_detail_url(environment, experiment))

    # Then
    audit = AuditLog.objects.filter(
        related_object_type=RelatedObjectType.EXPERIMENT.name
    ).last()
    assert audit is not None
    assert "deleted" in audit.log


def test_get_list__filter_by_multiple_statuses__returns_matching(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    project: "Project",
) -> None:
    # Given
    second_feature = Feature.objects.create(
        name="mv_feature_2",
        project=project,
        type=MULTIVARIATE,
        initial_value="control",
    )
    for pct in (50, 50):
        MultivariateFeatureOption.objects.create(
            feature=second_feature,
            default_percentage_allocation=pct,
            type="unicode",
            string_value=f"option_{pct}",
        )
    running_experiment = Experiment.objects.create(
        environment=environment,
        feature=second_feature,
        name="Running Experiment",
        hypothesis="hypothesis",
        status=ExperimentStatus.RUNNING,
    )

    # When — filter for both created and running
    response = admin_client_new.get(
        _list_url(environment),
        {"status": ["created", "running"]},
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    result_ids = {r["id"] for r in response.json()["results"]}
    assert result_ids == {experiment.id, running_experiment.id}


def test_get_list__invalid_status__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given / When
    response = admin_client_new.get(_list_url(environment), {"status": "garbage"})

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_get_list__mixed_valid_and_invalid_status__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
) -> None:
    # Given / When
    response = admin_client_new.get(
        _list_url(environment),
        {"status": ["running", "garbage"]},
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_delete__running_experiment__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given
    experiment.status = ExperimentStatus.RUNNING
    experiment.save()

    # When
    response = admin_client_new.delete(_detail_url(environment, experiment))

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert Experiment.objects.filter(id=experiment.id).exists()


@pytest.mark.parametrize(
    "method, action, data",
    [
        pytest.param("delete", None, None, id="delete"),
        pytest.param(
            "post", "complete", {"rollout_decision": "control"}, id="complete"
        ),
    ],
)
def test_experiment__deleted_concurrently__returns_404(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
    method: str,
    action: str | None,
    data: dict[str, str] | None,
) -> None:
    # Given
    experiment.status = ExperimentStatus.PAUSED
    experiment.save()
    mocker.patch.object(
        Experiment, "refresh_from_db", side_effect=Experiment.DoesNotExist
    )
    url = (
        _action_url(environment, experiment, action)
        if action
        else _detail_url(environment, experiment)
    )

    # When
    response = getattr(admin_client_new, method)(url, data=data, format="json")

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_patch__no_change__skips_audit_log(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given
    audit_count_before = AuditLog.objects.filter(
        related_object_type=RelatedObjectType.EXPERIMENT.name
    ).count()

    # When
    response = admin_client_new.patch(
        _detail_url(environment, experiment),
        data={"name": experiment.name},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    audit_count_after = AuditLog.objects.filter(
        related_object_type=RelatedObjectType.EXPERIMENT.name
    ).count()
    assert audit_count_after == audit_count_before


def test_post__inline_metric__creates_experiment_metric(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    metric: Metric,
    log: StructuredLogCapture,
    admin_client_new_user_context: dict[str, str],
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "With metric",
            "hypothesis": "It will work",
            "metrics": [
                {"metric": metric.id, "expected_direction": "increase"},
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    experiment_metric = ExperimentMetric.objects.get(
        experiment_id=response.json()["id"]
    )
    assert experiment_metric.metric == metric
    assert experiment_metric.expected_direction == ExpectedDirection.INCREASE

    assert {
        "level": "info",
        "event": "experiment.created",
        "organisation__id": environment.project.organisation_id,
        "project__id": environment.project_id,
        "environment__id": environment.id,
        "environment__key": environment.api_key,
        "experiment__id": response.json()["id"],
        "feature__id": multivariate_feature.id,
        "metrics__count": 1,
        "http__request__method": "POST",
        "http__route": "/api/v1/environments/{environment_api_key}/experiments/",
        **admin_client_new_user_context,
    } in log.events


def test_post__metric_from_other_environment__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    project: Project,
) -> None:
    # Given a metric defined in a sibling environment
    other_env = Environment.objects.create(name="Other", project=project)
    foreign = Metric.objects.create(
        environment=other_env,
        name="foreign",
        definition={"version": 1, "event": "x"},
    )

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "Foreign metric",
            "hypothesis": "Should fail",
            "metrics": [
                {"metric": foreign.id, "expected_direction": "increase"},
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert not Experiment.objects.filter(name="Foreign metric").exists()


def test_post__duplicate_metrics__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    metric: Metric,
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "Duplicate metrics",
            "hypothesis": "Should fail",
            "metrics": [
                {"metric": metric.id, "expected_direction": "increase"},
                {"metric": metric.id, "expected_direction": "decrease"},
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert not Experiment.objects.filter(name="Duplicate metrics").exists()


def test_post__invalid_expected_direction__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    metric: Metric,
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "Bad direction",
            "hypothesis": "Should fail",
            "metrics": [
                {"metric": metric.id, "expected_direction": "sideways"},
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_patch__metrics__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    metric: Metric,
) -> None:
    # Given / When
    response = admin_client_new.patch(
        _detail_url(environment, experiment),
        data={
            "metrics": [
                {"metric": metric.id, "expected_direction": "increase"},
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert not experiment.experiment_metrics.exists()


def test_get_list__with_attached_metric__returns_metrics(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    metric: Metric,
) -> None:
    # Given
    ExperimentMetric.objects.create(
        experiment=experiment,
        metric=metric,
        expected_direction=ExpectedDirection.INCREASE,
    )

    # When
    response = admin_client_new.get(_list_url(environment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    metrics_data = response.json()["results"][0]["metrics"]
    assert len(metrics_data) == 1
    assert metrics_data[0]["metric"] == metric.id
    assert metrics_data[0]["metric_name"] == metric.name
    assert metrics_data[0]["expected_direction"] == "increase"


def test_get_detail__with_attached_metric__returns_metrics(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    metric: Metric,
) -> None:
    # Given
    ExperimentMetric.objects.create(
        experiment=experiment,
        metric=metric,
        expected_direction=ExpectedDirection.INCREASE,
    )

    # When
    response = admin_client_new.get(_detail_url(environment, experiment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    metrics_data = response.json()["metrics"]
    assert len(metrics_data) == 1
    assert metrics_data[0]["metric"] == metric.id


def test_post__concurrent_create_race__returns_409(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    mocker: MockerFixture,
    log: StructuredLogCapture,
    admin_client_new_user_context: dict[str, str],
) -> None:
    # Given
    mocker.patch(
        "experimentation.views.ExperimentViewSet.perform_create",
        side_effect=IntegrityError(
            "duplicate key value violates unique constraint "
            '"unique_active_experiment_per_feature_env"'
        ),
    )

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "Race",
            "hypothesis": "Should 409",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_409_CONFLICT

    assert log.events == [
        {
            "level": "info",
            "event": "resource.create_failed",
            "organisation__id": environment.project.organisation_id,
            "project__id": environment.project_id,
            "environment__id": environment.id,
            "environment__key": environment.api_key,
            "resource__type": "experiment",
            "reason": "active_experiment_exists",
            "field": "feature",
            "http__request__method": "POST",
            "http__route": "/api/v1/environments/{environment_api_key}/experiments/",
            **admin_client_new_user_context,
        }
    ]


def test_post__other_integrity_error__logs_no_active_experiment(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    # Given
    mocker.patch(
        "experimentation.views.ExperimentViewSet.perform_create",
        side_effect=IntegrityError(
            "duplicate key value violates unique constraint "
            '"metric_attached_once_per_experiment"'
        ),
    )

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "experiment_rollout": _rollout(multivariate_feature),
            "name": "Race",
            "hypothesis": "Should 409",
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_409_CONFLICT
    assert log.events == []


def test_results__computed_row__returns_row(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given a previously computed results row
    payload = {
        "srm_p_value": 0.42,
        "metrics": [
            {
                "metric_id": 7,
                "variants": {
                    "control": {"n": 1000, "sum": 100.0, "sum_squares": 100.0}
                },
                "inference": {},
            }
        ],
    }
    ExperimentResults.objects.create(
        experiment=experiment,
        as_of=datetime(2026, 6, 11, 12, tzinfo=dt_timezone.utc),
        payload=payload,
    )

    # When
    response = admin_client_new.get(_action_url(environment, experiment, "results"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "results": {
            "as_of": "2026-06-11T12:00:00Z",
            "last_error_at": None,
            "refresh_requested_at": None,
            "payload": payload,
            "is_final": False,
        }
    }


def test_results__never_computed__returns_null(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_action_url(environment, experiment, "results"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {"results": None}


def test_results__failed_refresh__returns_error_marker_with_last_payload(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given a row whose last refresh failed after an earlier success
    payload: dict[str, object] = {"srm_p_value": None, "metrics": []}
    ExperimentResults.objects.create(
        experiment=experiment,
        as_of=datetime(2026, 6, 11, 11, tzinfo=dt_timezone.utc),
        payload=payload,
        last_error_at=datetime(2026, 6, 11, 12, tzinfo=dt_timezone.utc),
    )

    # When
    response = admin_client_new.get(_action_url(environment, experiment, "results"))

    # Then the stale data and the error marker are both surfaced
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "results": {
            "as_of": "2026-06-11T11:00:00Z",
            "last_error_at": "2026-06-11T12:00:00Z",
            "refresh_requested_at": None,
            "payload": payload,
            "is_final": False,
        }
    }


def test_results__experimentation_not_deployed__returns_403(
    admin_client_new: APIClient,
    settings: SettingsWrapper,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given
    settings.EXPERIMENTATION_ENABLED = False

    # When
    response = admin_client_new.get(_action_url(environment, experiment, "results"))

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_results__staff_user__returns_403(
    staff_client: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = staff_client.get(_action_url(environment, experiment, "results"))

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_refresh_results__started_experiment__enqueues_compute(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given
    experiment.status = ExperimentStatus.RUNNING
    experiment.started_at = datetime(2026, 6, 10, tzinfo=dt_timezone.utc)
    experiment.save()
    mock_compute = mocker.patch("experimentation.views.compute_experiment_results")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-results")
    )

    # Then
    assert response.status_code == status.HTTP_202_ACCEPTED
    mock_compute.delay.assert_called_once_with(
        kwargs={"experiment_id": experiment.id},
    )
    results = ExperimentResults.objects.get(experiment=experiment)
    assert results.refresh_requested_at is not None


@freeze_time("2026-06-11T12:00:00Z")
def test_refresh_results__requested_recently__returns_429_with_retry_after(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a refresh was requested a minute ago
    experiment.status = ExperimentStatus.RUNNING
    experiment.started_at = datetime(2026, 6, 10, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentResults.objects.create(
        experiment=experiment,
        refresh_requested_at=timezone.now() - timedelta(minutes=1),
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_results")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-results")
    )

    # Then the client is told when to retry
    assert response.status_code == status.HTTP_429_TOO_MANY_REQUESTS
    assert response.headers["Retry-After"] == "240"
    mock_compute.delay.assert_not_called()


def test_refresh_results__last_request_beyond_interval__enqueues_compute(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given the last refresh request is older than the minimum interval
    experiment.status = ExperimentStatus.RUNNING
    experiment.started_at = datetime(2026, 6, 10, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentResults.objects.create(
        experiment=experiment,
        refresh_requested_at=timezone.now() - RESULTS_REFRESH_MIN_INTERVAL,
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_results")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-results")
    )

    # Then
    assert response.status_code == status.HTTP_202_ACCEPTED
    mock_compute.delay.assert_called_once()


def test_refresh_results__completed_with_final_row__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a completed experiment whose row already covers the full window
    experiment.status = ExperimentStatus.COMPLETED
    experiment.started_at = datetime(2026, 6, 1, tzinfo=dt_timezone.utc)
    experiment.ended_at = datetime(2026, 6, 8, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentResults.objects.create(
        experiment=experiment,
        as_of=experiment.ended_at,
        payload={"srm_p_value": None, "metrics": []},
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_results")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-results")
    )

    # Then a final row is not recomputed
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    mock_compute.delay.assert_not_called()


def test_refresh_results__completed_with_stale_row__enqueues_compute(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a completed experiment last computed before it ended
    experiment.status = ExperimentStatus.COMPLETED
    experiment.started_at = datetime(2026, 6, 1, tzinfo=dt_timezone.utc)
    experiment.ended_at = datetime(2026, 6, 8, tzinfo=dt_timezone.utc)
    experiment.save()
    ExperimentResults.objects.create(
        experiment=experiment,
        as_of=datetime(2026, 6, 7, tzinfo=dt_timezone.utc),
        payload={"srm_p_value": None, "metrics": []},
    )
    mock_compute = mocker.patch("experimentation.views.compute_experiment_results")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-results")
    )

    # Then the finalising refresh is allowed
    assert response.status_code == status.HTTP_202_ACCEPTED
    mock_compute.delay.assert_called_once()


def test_refresh_results__not_started_experiment__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    mocker: MockerFixture,
) -> None:
    # Given a created experiment that has never started
    mock_compute = mocker.patch("experimentation.views.compute_experiment_results")

    # When
    response = admin_client_new.post(
        _action_url(environment, experiment, "refresh-results")
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    mock_compute.delay.assert_not_called()


def test_refresh_results__staff_user__returns_403(
    staff_client: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = staff_client.post(
        _action_url(environment, experiment, "refresh-results")
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_detail__env_level_allocations__returns_environment_percentages(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
    multivariate_feature: Feature,
) -> None:
    # Given
    env_fs = FeatureState.objects.get(
        feature=multivariate_feature,
        environment=environment,
        identity__isnull=True,
        feature_segment__isnull=True,
    )
    env_allocations = [10.0, 20.0, 70.0]
    for mv_fsv, alloc in zip(
        MultivariateFeatureStateValue.objects.filter(feature_state=env_fs).order_by(
            "multivariate_feature_option_id"
        ),
        env_allocations,
    ):
        mv_fsv.percentage_allocation = alloc
        mv_fsv.save()

    # When
    response = admin_client_new.get(_detail_url(environment, experiment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    options = response.json()["feature"]["multivariate_options"]
    returned_allocs = sorted(o["default_percentage_allocation"] for o in options)
    assert returned_allocs == sorted(env_allocations)


def test_experiment_feature_serializer__no_environment_context__raises(
    multivariate_feature: Feature,
) -> None:
    # Given
    serializer = ExperimentFeatureSerializer(multivariate_feature, context={})

    # When / Then
    with pytest.raises(ValueError, match="requires 'environment' in context"):
        serializer.data


def test_experiment_feature_serializer__no_env_feature_state__raises(
    environment: Environment,
    multivariate_feature: Feature,
) -> None:
    # Given
    FeatureState.objects.filter(
        feature=multivariate_feature,
        environment=environment,
        identity__isnull=True,
        feature_segment__isnull=True,
    ).delete()
    serializer = ExperimentFeatureSerializer(
        multivariate_feature, context={"environment": environment}
    )

    # When / Then
    with pytest.raises(ValueError, match="No environment feature state found"):
        serializer.data


def test_post__with_experiment_rollout__creates_rollout(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    option_a, option_b, option_c = multivariate_options

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "Rollout experiment",
            "hypothesis": "It will work",
            "experiment_rollout": {
                "enabled": True,
                "rollout_percentage": 30,
                "feature_state_value": {"type": "string", "value": "control"},
                "multivariate_feature_state_values": [
                    {
                        "multivariate_feature_option": option_a.id,
                        "percentage_allocation": 60,
                    },
                    {
                        "multivariate_feature_option": option_b.id,
                        "percentage_allocation": 40,
                    },
                    {
                        "multivariate_feature_option": option_c.id,
                        "percentage_allocation": 0.0,
                    },
                ],
            },
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    experiment = Experiment.objects.get(id=response.json()["id"])
    assert experiment.rollout_segment is not None
    assert experiment.rollout_segment.is_system_segment is True


def test_post__with_experiment_rollout__zeroes_default_allocations(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    option_a, option_b, option_c = multivariate_options

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "Rollout experiment",
            "hypothesis": "It will work",
            "experiment_rollout": {
                "enabled": True,
                "rollout_percentage": 30,
                "feature_state_value": {"type": "string", "value": "control"},
                "multivariate_feature_state_values": [
                    {
                        "multivariate_feature_option": option_a.id,
                        "percentage_allocation": 60,
                    },
                    {
                        "multivariate_feature_option": option_b.id,
                        "percentage_allocation": 40,
                    },
                    {
                        "multivariate_feature_option": option_c.id,
                        "percentage_allocation": 0.0,
                    },
                ],
            },
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    experiment = Experiment.objects.get(id=response.json()["id"])
    env_default_state = FeatureState.objects.get(
        feature=multivariate_feature,
        environment=environment,
        identity__isnull=True,
        feature_segment__isnull=True,
    )
    default_allocations = {
        mv.multivariate_feature_option_id: mv.percentage_allocation
        for mv in env_default_state.multivariate_feature_state_values.all()
    }
    assert default_allocations == {option_a.id: 0, option_b.id: 0, option_c.id: 0}

    # The rollout segment override keeps the experiment's own split.
    override = FeatureState.objects.get(
        feature=multivariate_feature,
        environment=environment,
        feature_segment__segment=experiment.rollout_segment,
    )
    override_allocations = {
        mv.multivariate_feature_option_id: mv.percentage_allocation
        for mv in override.multivariate_feature_state_values.all()
    }
    assert override_allocations == {
        option_a.id: 60.0,
        option_b.id: 40.0,
        option_c.id: 0.0,
    }


def test_post__with_experiment_rollout_v2_versioning__zeroes_default_allocations(
    admin_client_new: APIClient,
    environment_v2_versioning: Environment,
    multivariate_feature: Feature,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    option_a, option_b, option_c = multivariate_options

    # When
    response = admin_client_new.post(
        _list_url(environment_v2_versioning),
        data={
            "feature": multivariate_feature.id,
            "name": "Rollout experiment",
            "hypothesis": "It will work",
            "experiment_rollout": {
                "enabled": True,
                "rollout_percentage": 30,
                "feature_state_value": {"type": "string", "value": "control"},
                "multivariate_feature_state_values": [
                    {
                        "multivariate_feature_option": option_a.id,
                        "percentage_allocation": 60,
                    },
                    {
                        "multivariate_feature_option": option_b.id,
                        "percentage_allocation": 40,
                    },
                    {
                        "multivariate_feature_option": option_c.id,
                        "percentage_allocation": 0.0,
                    },
                ],
            },
        },
        format="json",
    )

    # Then the live environment default has its allocations zeroed
    assert response.status_code == status.HTTP_201_CREATED
    experiment = Experiment.objects.get(id=response.json()["id"])
    env_default_state = FeatureState.objects.get_live_feature_states(
        environment=environment_v2_versioning,
        additional_filters=Q(feature_segment__isnull=True, identity__isnull=True),
        feature_id=multivariate_feature.id,
    ).latest("id")
    default_allocations = {
        mv.multivariate_feature_option_id: mv.percentage_allocation
        for mv in env_default_state.multivariate_feature_state_values.all()
    }
    assert default_allocations == {option_a.id: 0, option_b.id: 0, option_c.id: 0}

    # and the live rollout segment override keeps the experiment's own split
    override = FeatureState.objects.get_live_feature_states(
        environment=environment_v2_versioning,
        additional_filters=Q(feature_segment__segment=experiment.rollout_segment),
        feature_id=multivariate_feature.id,
    ).latest("id")
    override_allocations = {
        mv.multivariate_feature_option_id: mv.percentage_allocation
        for mv in override.multivariate_feature_state_values.all()
    }
    assert override_allocations == {
        option_a.id: 60.0,
        option_b.id: 40.0,
        option_c.id: 0.0,
    }


def test_post__rollout_allocations_exceed_100__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    option_a, option_b, option_c = multivariate_options

    # When the allocations sum to more than 100%
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "Rollout experiment",
            "hypothesis": "It will work",
            "experiment_rollout": {
                "enabled": True,
                "rollout_percentage": 30,
                "feature_state_value": {"type": "string", "value": "control"},
                "multivariate_feature_state_values": [
                    {
                        "multivariate_feature_option": option_a.id,
                        "percentage_allocation": 60,
                    },
                    {
                        "multivariate_feature_option": option_b.id,
                        "percentage_allocation": 60,
                    },
                    {
                        "multivariate_feature_option": option_c.id,
                        "percentage_allocation": 0.0,
                    },
                ],
            },
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "exceed" in str(response.json()).lower()


def test_post__rollout_mv_option_not_on_feature__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
) -> None:
    # Given
    unknown_option_id = 999999

    # When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "Rollout experiment",
            "hypothesis": "It will work",
            "experiment_rollout": {
                "enabled": True,
                "rollout_percentage": 30,
                "feature_state_value": {"type": "string", "value": "control"},
                "multivariate_feature_state_values": [
                    {
                        "multivariate_feature_option": unknown_option_id,
                        "percentage_allocation": 100,
                    },
                ],
            },
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == [f"Variant not found: {unknown_option_id}."]


def test_action_rollout__valid__updates_percentage(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    option_a, option_b, option_c = multivariate_options

    # When
    response = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data={
            "enabled": False,
            "rollout_percentage": 75,
            "feature_state_value": {"type": "string", "value": "control"},
            "multivariate_feature_state_values": [
                {
                    "multivariate_feature_option": option_a.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_b.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_c.id,
                    "percentage_allocation": 0.0,
                },
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    experiment_with_rollout.refresh_from_db()
    assert experiment_with_rollout.rollout_segment is not None
    rules_data = experiment_with_rollout.rollout_segment.rules_data
    assert rules_data is not None
    assert rules_data[0]["conditions"][0]["value"] == "75.0"
    condition = Condition.objects.get(
        rule__segment=experiment_with_rollout.rollout_segment
    )
    assert condition.value == "0.0"


def test_action_rollout__running_experiment__updates_percentage(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    experiment_with_rollout.status = ExperimentStatus.RUNNING
    experiment_with_rollout.save()
    option_a, option_b, option_c = multivariate_options

    # When
    response = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data={
            "enabled": True,
            "rollout_percentage": 75,
            "feature_state_value": {"type": "string", "value": "control"},
            "multivariate_feature_state_values": [
                {
                    "multivariate_feature_option": option_a.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_b.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_c.id,
                    "percentage_allocation": 0.0,
                },
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    condition = Condition.objects.get(
        rule__segment=experiment_with_rollout.rollout_segment
    )
    assert condition.value == "75.0"


def test_action_rollout__completed_experiment__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    experiment_with_rollout.status = ExperimentStatus.COMPLETED
    experiment_with_rollout.save()
    option_a, option_b, option_c = multivariate_options

    # When
    response = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data={
            "enabled": True,
            "rollout_percentage": 75,
            "feature_state_value": {"type": "string", "value": "control"},
            "multivariate_feature_state_values": [
                {
                    "multivariate_feature_option": option_a.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_b.id,
                    "percentage_allocation": 50,
                },
                {
                    "multivariate_feature_option": option_c.id,
                    "percentage_allocation": 0.0,
                },
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_action_rollout__mv_option_not_on_feature__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
) -> None:
    # Given
    unknown_option_id = 999999

    # When
    response = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data={
            "enabled": True,
            "rollout_percentage": 75,
            "feature_state_value": {"type": "string", "value": "control"},
            "multivariate_feature_state_values": [
                {
                    "multivariate_feature_option": unknown_option_id,
                    "percentage_allocation": 100,
                },
            ],
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == [f"Variant not found: {unknown_option_id}."]


def test_action_rollout__without_variants__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data={
            "enabled": True,
            "rollout_percentage": 75,
            "feature_state_value": {"type": "string", "value": "control"},
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == {
        "multivariate_feature_state_values": ["This field is required."]
    }


def test_patch__experiment_rollout_on_update__returns_400(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.patch(
        _detail_url(environment, experiment),
        data={
            "experiment_rollout": {
                "enabled": True,
                "rollout_percentage": 30,
                "feature_state_value": {"type": "string", "value": "control"},
            },
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "Cannot change the rollout" in str(response.json())


def test_get_detail__with_rollout__returns_rollout(
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
    multivariate_options: list[MultivariateFeatureOption],
) -> None:
    # Given
    option_a, option_b, option_c = multivariate_options

    # When
    response = admin_client_new.get(_detail_url(environment, experiment_with_rollout))

    # Then
    assert response.status_code == status.HTTP_200_OK
    rollout = response.json()["experiment_rollout"]
    assert rollout["enabled"] is True
    assert rollout["rollout_percentage"] == 20.0
    assert rollout["feature_state_value"] == {"type": "string", "value": "control"}
    assert {
        (mv["multivariate_feature_option"], mv["percentage_allocation"])
        for mv in rollout["multivariate_feature_state_values"]
    } == {(option_a.id, 50.0), (option_b.id, 50.0), (option_c.id, 0.0)}


def test_get_detail__without_rollout__returns_null(
    admin_client_new: APIClient,
    environment: Environment,
    experiment: Experiment,
) -> None:
    # Given / When
    response = admin_client_new.get(_detail_url(environment, experiment))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["experiment_rollout"] is None


class RolloutPayloadFactory(Protocol):
    def __call__(self, **overrides: object) -> dict[str, object]: ...


@pytest.fixture()
def rollout_payload(
    multivariate_options: list[MultivariateFeatureOption],
) -> RolloutPayloadFactory:
    """Make rollout request bodies, with every variant weighted 0 unless given."""

    def _make(**overrides: object) -> dict[str, object]:
        return {
            "enabled": True,
            "rollout_percentage": 30,
            "feature_state_value": {"type": "string", "value": "control"},
            "multivariate_feature_state_values": [
                {"multivariate_feature_option": option.id, "percentage_allocation": 0}
                for option in multivariate_options
            ],
            **overrides,
        }

    return _make


def test_post__with_audience__creates_rollout_and_returns_audience(
    rollout_payload: RolloutPayloadFactory,
    admin_client_new: APIClient,
    environment: Environment,
    multivariate_feature: Feature,
    audience_segment: Segment,
) -> None:
    # Given / When
    response = admin_client_new.post(
        _list_url(environment),
        data={
            "feature": multivariate_feature.id,
            "name": "Rollout experiment",
            "hypothesis": "It will work",
            "experiment_rollout": rollout_payload(
                audience={"match": "all", "segment_ids": [audience_segment.id]}
            ),
        },
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    experiment = Experiment.objects.get(id=response.json()["id"])
    detail = admin_client_new.get(_detail_url(environment, experiment))
    assert detail.json()["experiment_rollout"]["audience"] == {
        "match": "all",
        "segments": [
            {
                "id": audience_segment.id,
                "name": audience_segment.name,
                "is_cohort": False,
                "cohort_source_type": None,
                "deleted": False,
            }
        ],
    }


def test_action_rollout__audience_while_not_serving__updates_audience(
    rollout_payload: RolloutPayloadFactory,
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
    audience_segment: Segment,
) -> None:
    # Given a rollout taken out of service, since an enabled one freezes the
    # audience it enrolled identities by
    disable = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data=rollout_payload(enabled=False),
        format="json",
    )
    assert disable.status_code == status.HTTP_200_OK

    # When
    response = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data=rollout_payload(
            enabled=False,
            audience={"match": "any", "segment_ids": [audience_segment.id]},
        ),
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    detail = admin_client_new.get(_detail_url(environment, experiment_with_rollout))
    assert detail.json()["experiment_rollout"]["audience"] == {
        "match": "any",
        "segments": [
            {
                "id": audience_segment.id,
                "name": audience_segment.name,
                "is_cohort": False,
                "cohort_source_type": None,
                "deleted": False,
            }
        ],
    }


def test_action_rollout__more_segments_than_the_cap__returns_400(
    rollout_payload: RolloutPayloadFactory,
    admin_client_new: APIClient,
    environment: Environment,
    experiment_with_rollout: Experiment,
    audience_segment: Segment,
) -> None:
    # Given / When
    response = admin_client_new.patch(
        _action_url(environment, experiment_with_rollout, "rollout"),
        data=rollout_payload(
            audience={
                "match": "any",
                "segment_ids": [audience_segment.id] * (MAX_AUDIENCE_SEGMENTS + 1),
            }
        ),
        format="json",
    )

    # Then the field rejects it before the service is reached
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "no more than" in str(response.json())
