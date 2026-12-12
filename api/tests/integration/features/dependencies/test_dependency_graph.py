import pytest
from rest_framework.test import APIClient

from features.models import Feature

pytestmark = pytest.mark.usefixtures("versioned_environment")


def test_get_environment_dependency_graph__with_edges__returns_all(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    prerequisite = Feature.objects.create(name="payments", project_id=project)
    feature = Feature.objects.create(name="checkout", project_id=project)
    admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/{feature.id}/"
        f"dependencies/{prerequisite.id}/",
    )

    # When
    response = admin_client.get(
        f"/api/v1/environments/{environment_api_key}/feature-dependency-graph/",
    )

    # Then
    assert response.status_code == 200
    body = response.json()
    assert len(body["edges"]) == 1
    assert body["edges"][0]["prerequisite"]["name"] == "payments"
    assert body["summary"]["relationship_count"] == 1
    assert "features" in body
    assert body["environment"]["name"]


def test_get_environment_dependency_graph__prerequisite_system_segment_disabled__uses_environment_default(
    admin_client: APIClient,
    environment: int,
    environment_api_key: str,
    project: int,
) -> None:
    """Prerequisite system segments store a disabled override; explorer must not treat that as configured off."""
    from environments.models import Environment
    from features.models import FeatureState

    # Given
    env = Environment.objects.get(id=environment)
    prerequisite = Feature.objects.create(name="payments", project_id=project)
    feature = Feature.objects.create(name="checkout", project_id=project)
    FeatureState.objects.filter(
        feature=feature,
        environment=env,
        feature_segment__isnull=True,
        identity__isnull=True,
    ).update(enabled=True)
    FeatureState.objects.filter(
        feature=prerequisite,
        environment=env,
        feature_segment__isnull=True,
        identity__isnull=True,
    ).update(enabled=False)

    admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/{feature.id}/"
        f"dependencies/{prerequisite.id}/",
    )

    # When
    response = admin_client.get(
        f"/api/v1/environments/{environment_api_key}/feature-dependency-graph/",
    )

    # Then
    assert response.status_code == 200
    body = response.json()
    by_name = {row["name"]: row for row in body["features"]}
    assert by_name["checkout"]["configured_enabled"] is True
    assert by_name["checkout"]["effective_status"] == "blocked"
    assert by_name["payments"]["configured_enabled"] is False
    assert by_name["payments"]["effective_status"] == "disabled"
