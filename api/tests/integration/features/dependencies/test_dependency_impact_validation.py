import pytest
from rest_framework.test import APIClient

from features.models import Feature

pytestmark = pytest.mark.usefixtures("versioned_environment")


def test_get_dependency_impact__post_request__returns_method_not_allowed(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    feature = Feature.objects.create(name="solo", project_id=project)

    # When
    response = admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/"
        f"{feature.id}/dependency-impact/",
    )

    # Then
    assert response.status_code == 405


def test_get_dependency_impact__rejected_nested_edge__lists_only_persisted_dependents(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    """Only edges created via the dependencies API appear in transitive impact."""
    # Given
    payments = Feature.objects.create(name="payments", project_id=project)
    checkout = Feature.objects.create(name="checkout", project_id=project)
    express = Feature.objects.create(name="express", project_id=project)

    admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/{checkout.id}/"
        f"dependencies/{payments.id}/",
    )
    blocked = admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/{express.id}/"
        f"dependencies/{checkout.id}/",
    )
    assert blocked.status_code == 400

    # When
    response = admin_client.get(
        f"/api/v1/environments/{environment_api_key}/features/"
        f"{payments.id}/dependency-impact/",
    )

    # Then
    assert response.status_code == 200
    body = response.json()
    dependent_names = {
        row["dependent"]["name"] for row in body["transitive_dependents"]
    }
    assert dependent_names == {"checkout"}


def test_get_dependency_impact__prerequisite_with_segment__segments_are_evidence_only(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    payments = Feature.objects.create(name="payments", project_id=project)
    checkout = Feature.objects.create(name="checkout", project_id=project)
    admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/{checkout.id}/"
        f"dependencies/{payments.id}/",
    )

    # When
    response = admin_client.get(
        f"/api/v1/environments/{environment_api_key}/features/"
        f"{payments.id}/dependency-impact/",
    )

    # Then
    body = response.json()
    assert isinstance(body["referencing_segments"], list)
    assert body["transitive_dependents"][0]["dependent"]["name"] == "checkout"
    assert "code_references_are_usage_evidence_not_dependencies" in body["limitations"]
    assert "identity_overrides_not_evaluated" in body["limitations"]


def test_create_dependency__nested_prerequisite_target__rejected(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    """A flag cannot depend on another flag that already has its own prerequisite."""
    # Given
    payments = Feature.objects.create(name="payments", project_id=project)
    checkout = Feature.objects.create(name="checkout", project_id=project)
    express = Feature.objects.create(name="express", project_id=project)

    admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/{checkout.id}/"
        f"dependencies/{payments.id}/",
    )

    # When
    response = admin_client.post(
        f"/api/v1/environments/{environment_api_key}/features/{express.id}/"
        f"dependencies/{checkout.id}/",
    )

    # Then
    assert response.status_code == 400
