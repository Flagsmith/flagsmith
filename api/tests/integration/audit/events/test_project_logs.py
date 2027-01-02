import pytest
from pytest_mock import MockerFixture
from rest_framework.test import APIClient

from projects.models import Project
from tests.types import CaptureAuditLogsFixture
from users.models import FFAdminUser


@pytest.fixture
def project(organisation: int) -> int:
    """Create a project outside the API, so it records no audit log."""
    return Project.objects.create(  # type: ignore[no-any-return]  # Removable once django-softdelete is typed
        name="Orangify website", organisation_id=organisation
    ).id


@pytest.mark.parametrize(
    "audit_logs_url",
    [
        "/api/v1/organisations/{organisation}/audit/?is_organisation_level=true",
        "/api/v1/projects/{project}/audit/",
    ],
)
def test_create_project__organisation_admin__shows_in_audit_logs(
    admin_client: APIClient,
    admin_user: FFAdminUser,
    audit_logs_url: str,
    organisation: int,
) -> None:
    # Given / When
    project_id = admin_client.post(
        "/api/v1/projects/",
        {"name": "Orangify website", "organisation": organisation},
        format="json",
    ).json()["id"]

    # Then
    response = admin_client.get(
        audit_logs_url.format(organisation=organisation, project=project_id)
    )
    assert response.status_code == 200
    [log] = response.json()["results"]
    assert log["log"] == "Project `Orangify website` created."
    assert log["author"]["id"] == admin_user.id
    assert log["organisation"]["id"] == organisation
    assert log["project"]["id"] == project_id
    assert log["related_object_type"] == "PROJECT"
    assert log["related_object_id"] == project_id


def test_delete_project__organisation_admin__shows_in_organisation_audit_logs(
    admin_client: APIClient,
    admin_user: FFAdminUser,
    organisation: int,
    project: int,
) -> None:
    # Given / When
    admin_client.delete(f"/api/v1/projects/{project}/")

    # Then
    response = admin_client.get(
        f"/api/v1/organisations/{organisation}/audit/?is_organisation_level=true"
    )
    assert response.status_code == 200
    [log] = response.json()["results"]
    assert log["log"] == "Project `Orangify website` deleted."
    assert log["author"]["id"] == admin_user.id
    assert log["organisation"]["id"] == organisation
    assert log["project"]["id"] == project
    assert log["related_object_type"] == "PROJECT"
    assert log["related_object_id"] == project


def test_create_project__master_api_key__attributes_audit_log_to_key(
    admin_master_api_key_client: APIClient,
    admin_master_api_key_prefix: str,
    capture_audit_logs: CaptureAuditLogsFixture,
    organisation: int,
) -> None:
    # Given / When
    with capture_audit_logs() as audit_logs:
        response = admin_master_api_key_client.post(
            "/api/v1/projects/",
            {"name": "Orangify website", "organisation": organisation},
            format="json",
        )

    # Then
    assert response.status_code == 201
    assert list(audit_logs.values("log", "author_id", "master_api_key__prefix")) == [
        {
            "log": "Project `Orangify website` created.",
            "author_id": None,
            "master_api_key__prefix": admin_master_api_key_prefix,
        }
    ]


def test_delete_project__master_api_key__attributes_audit_log_to_key(
    admin_master_api_key_client: APIClient,
    admin_master_api_key_prefix: str,
    capture_audit_logs: CaptureAuditLogsFixture,
    project: int,
) -> None:
    # Given / When
    with capture_audit_logs() as audit_logs:
        response = admin_master_api_key_client.delete(f"/api/v1/projects/{project}/")

    # Then
    assert response.status_code == 204
    assert list(audit_logs.values("log", "author_id", "master_api_key__prefix")) == [
        {
            "log": "Project `Orangify website` deleted.",
            "author_id": None,
            "master_api_key__prefix": admin_master_api_key_prefix,
        }
    ]


def test_create_project__organisation_admin__does_not_rebuild_environment_documents(
    admin_client: APIClient,
    mocker: MockerFixture,
    organisation: int,
) -> None:
    # Given
    process_environment_update = mocker.patch(
        "environments.tasks.process_environment_update"
    )

    # When
    response = admin_client.post(
        "/api/v1/projects/",
        {"name": "Orangify website", "organisation": organisation},
        format="json",
    )

    # Then
    assert response.status_code == 201
    process_environment_update.delay.assert_not_called()


def test_delete_project__organisation_admin__does_not_rebuild_environment_documents(
    admin_client: APIClient,
    mocker: MockerFixture,
    project: int,
) -> None:
    # Given
    process_environment_update = mocker.patch(
        "environments.tasks.process_environment_update"
    )

    # When
    response = admin_client.delete(f"/api/v1/projects/{project}/")

    # Then
    assert response.status_code == 204
    process_environment_update.delay.assert_not_called()
