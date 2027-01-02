from rest_framework import status
from rest_framework.test import APIClient

from segments.models import Segment

SEGMENT_RULES = [{"type": "ALL", "rules": [], "conditions": []}]
DUPLICATE_NAME_ERROR = {
    "name": ["A segment with this name already exists in this project."]
}


def test_create_segment__duplicate_name_in_project__returns_400(
    admin_client: APIClient,
    project: int,
) -> None:
    # Given
    create_response = admin_client.post(
        f"/api/v1/projects/{project}/segments/",
        data={"name": "beta_users", "rules": SEGMENT_RULES},
        format="json",
    )
    assert create_response.status_code == status.HTTP_201_CREATED

    # When
    response = admin_client.post(
        f"/api/v1/projects/{project}/segments/",
        data={"name": "beta_users", "rules": SEGMENT_RULES},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == DUPLICATE_NAME_ERROR
    assert (
        Segment.live_objects.filter(project_id=project, name="beta_users").count() == 1
    )


def test_update_segment__rename_to_existing_name__returns_400(
    admin_client: APIClient,
    project: int,
) -> None:
    # Given
    first_response = admin_client.post(
        f"/api/v1/projects/{project}/segments/",
        data={"name": "beta_users", "rules": SEGMENT_RULES},
        format="json",
    )
    second_response = admin_client.post(
        f"/api/v1/projects/{project}/segments/",
        data={"name": "alpha_users", "rules": SEGMENT_RULES},
        format="json",
    )
    assert first_response.status_code == status.HTTP_201_CREATED
    assert second_response.status_code == status.HTTP_201_CREATED
    second_segment_id = second_response.json()["id"]

    # When
    response = admin_client.patch(
        f"/api/v1/projects/{project}/segments/{second_segment_id}/",
        data={"name": "beta_users"},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == DUPLICATE_NAME_ERROR
    assert Segment.objects.get(id=second_segment_id).name == "alpha_users"


def test_create_segment__same_name_in_different_project__returns_201(
    admin_client: APIClient,
    organisation: int,
    project: int,
) -> None:
    # Given
    create_response = admin_client.post(
        f"/api/v1/projects/{project}/segments/",
        data={"name": "beta_users", "rules": SEGMENT_RULES},
        format="json",
    )
    assert create_response.status_code == status.HTTP_201_CREATED
    other_project_response = admin_client.post(
        "/api/v1/projects/",
        data={"name": "Other Project", "organisation": organisation},
        format="json",
    )
    assert other_project_response.status_code == status.HTTP_201_CREATED
    other_project = other_project_response.json()["id"]

    # When
    response = admin_client.post(
        f"/api/v1/projects/{other_project}/segments/",
        data={"name": "beta_users", "rules": SEGMENT_RULES},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert response.json()["name"] == "beta_users"
    assert response.json()["project"] == other_project


def test_clone_segment__duplicate_name__returns_400(
    admin_client: APIClient,
    project: int,
) -> None:
    # Given
    create_response = admin_client.post(
        f"/api/v1/projects/{project}/segments/",
        data={"name": "beta_users", "rules": SEGMENT_RULES},
        format="json",
    )
    assert create_response.status_code == status.HTTP_201_CREATED
    segment_id = create_response.json()["id"]

    # When
    response = admin_client.post(
        f"/api/v1/projects/{project}/segments/{segment_id}/clone/",
        data={"name": "beta_users"},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == DUPLICATE_NAME_ERROR
    assert (
        Segment.live_objects.filter(project_id=project, name="beta_users").count() == 1
    )


def test_update_segment__legacy_duplicate_unchanged_name__returns_200(
    admin_client: APIClient,
    project: int,
) -> None:
    # Given
    first_segment = Segment.objects.create(name="beta_users", project_id=project)
    second_segment = Segment.objects.create(name="beta_users", project_id=project)

    # When
    response = admin_client.patch(
        f"/api/v1/projects/{project}/segments/{second_segment.id}/",
        data={"name": "beta_users", "description": "kept for compatibility"},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    first_segment.refresh_from_db()
    second_segment.refresh_from_db()
    assert first_segment.name == "beta_users"
    assert second_segment.name == "beta_users"
    assert second_segment.description == "kept for compatibility"
