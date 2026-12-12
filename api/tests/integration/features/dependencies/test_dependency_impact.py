import pytest
from rest_framework.test import APIClient

from features.models import Feature

pytestmark = pytest.mark.usefixtures("versioned_environment")


def test_get_dependency_impact__feature_with_dependent__returns_structural_downstream(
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
        f"/api/v1/environments/{environment_api_key}/features/"
        f"{prerequisite.id}/dependency-impact/",
    )

    # Then
    assert response.status_code == 200
    body = response.json()
    assert body["feature"]["name"] == "payments"
    assert len(body["direct_dependents"]) == 1
    assert body["direct_dependents"][0]["feature"]["name"] == "checkout"
    assert len(body["transitive_dependents"]) == 1
    assert body["referencing_segments"]
    assert body["code_reference_count"] == 0
    assert "structural_impact_only" in body["limitations"]


def test_get_dependency_impact__unauthenticated__rejected(
    client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    feature = Feature.objects.create(name="solo", project_id=project)

    # When
    response = client.get(
        f"/api/v1/environments/{environment_api_key}/features/"
        f"{feature.id}/dependency-impact/",
    )

    # Then
    assert response.status_code == 401
