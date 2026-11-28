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