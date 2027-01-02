import json

from django.urls import reverse
from pytest_structlog import StructuredLogCapture
from rest_framework import status
from rest_framework.test import APIClient

from integrations.datadog.models import DataDogConfiguration
from projects.models import Project
from users.models import FFAdminUser


def test_datadog_config__post_valid_data__creates_configuration(
    admin_client: APIClient,
    project: Project,
    admin_user: FFAdminUser,
    log: StructuredLogCapture,
) -> None:
    # Given
    data = {
        "base_url": "http://test.com",
        "api_key": "abc-123",
        "use_custom_source": True,
    }
    url = reverse("api-v1:projects:integrations-datadog-list", args=[project.id])
    # When
    response = admin_client.post(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert DataDogConfiguration.objects.filter(project=project).count() == 1

    created_config = DataDogConfiguration.objects.filter(project=project).first()
    assert created_config.base_url == data["base_url"]
    assert created_config.api_key == data["api_key"]
    assert created_config.use_custom_source == data["use_custom_source"]

    assert log.events == [
        {
            "level": "info",
            "event": "integration.created",
            "organisation__id": project.organisation_id,
            "project__id": project.id,
            "integration__type": "datadog",
            "http__request__method": "POST",
            "http__route": "/api/v1/projects/{project_pk}/integrations/datadog/",
            "user__id": str(admin_user.uuid),
        }
    ]


def test_create_datadog_configuration__no_api_key__logs_create_failed(
    admin_client: APIClient,
    admin_user: FFAdminUser,
    project: Project,
    log: StructuredLogCapture,
) -> None:
    # Given / When
    response = admin_client.post(
        f"/api/v1/projects/{project.id}/integrations/datadog/",
        data={"base_url": "http://test.com"},
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST

    assert log.events == [
        {
            "level": "info",
            "event": "resource.create_failed",
            "organisation__id": project.organisation_id,
            "project__id": project.id,
            "resource__type": "integration",
            "reason": "required",
            "field": "api_key",
            "http__request__method": "POST",
            "http__route": "/api/v1/projects/{project_pk}/integrations/datadog/",
            "user__id": str(admin_user.uuid),
        }
    ]


def test_datadog_config__post_duplicate__returns_bad_request(
    admin_client: APIClient,
    project: Project,
) -> None:
    # Given
    DataDogConfiguration.objects.create(
        base_url="http://test.com", api_key="api_123", project=project
    )
    data = {"base_url": "http://test.com", "api_key": "abc-123"}
    url = reverse("api-v1:projects:integrations-datadog-list", args=[project.id])

    # When
    response = admin_client.post(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert DataDogConfiguration.objects.filter(project=project).count() == 1


def test_datadog_config__put_updated_data__updates_configuration(
    admin_client: APIClient,
    project: Project,
) -> None:
    # Given
    config = DataDogConfiguration.objects.create(
        base_url="http://test.com", api_key="api_123", project=project
    )
    api_key_updated = "new api"
    data = {"base_url": config.base_url, "api_key": api_key_updated}

    # When
    url = reverse(
        "api-v1:projects:integrations-datadog-detail",
        args=[project.id, config.id],
    )
    response = admin_client.put(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )
    config.refresh_from_db()

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert config.api_key == api_key_updated


def test_datadog_config__get_list__returns_configurations(
    admin_client: APIClient,
    project: Project,
) -> None:
    # Given
    config = DataDogConfiguration.objects.create(
        base_url="http://test.com", api_key="api_123", project=project
    )
    url = reverse("api-v1:projects:integrations-datadog-list", args=[project.id])

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.data == [
        {
            "api_key": config.api_key,
            "base_url": config.base_url,
            "id": config.id,
            "use_custom_source": False,
        }
    ]


def test_datadog_config__delete_existing__removes_configuration(
    admin_client: APIClient,
    project: Project,
) -> None:
    # Given
    config = DataDogConfiguration.objects.create(
        base_url="http://test.com", api_key="api_123", project=project
    )
    # When
    url = reverse(
        "api-v1:projects:integrations-datadog-detail",
        args=[project.id, config.id],
    )
    response = admin_client.delete(url)

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not DataDogConfiguration.objects.filter(project=project).exists()


def test_datadog_config__project_with_deleted_config__creates_new_configuration(  # type: ignore[no-untyped-def]
    admin_client, project, deleted_datadog_configuration
):
    # Given
    url = reverse("api-v1:projects:integrations-datadog-list", args=[project.id])

    api_key, base_url = "some-key", "https://api.newrelic.com/"

    # When
    response = admin_client.post(
        path=url,
        data=json.dumps({"api_key": api_key, "base_url": base_url}),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED

    response_json = response.json()
    assert response_json["api_key"] == api_key
    assert response_json["base_url"] == base_url


def test_datadog_project_view__no_permissions__return_expected(
    staff_client: APIClient,
    project: Project,
) -> None:
    # Given
    data = {
        "base_url": "http://test.com",
        "api_key": "abc-123",
        "use_custom_source": True,
    }
    url = reverse("api-v1:projects:integrations-datadog-list", args=[project.id])

    # When
    response = staff_client.post(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert not DataDogConfiguration.objects.filter(project=project).exists()


def test_datadog_config__private_ip_base_url__returns_bad_request(
    admin_client: APIClient,
    project: Project,
) -> None:
    # Given
    data = {
        "base_url": "http://169.254.169.254/",
        "api_key": "abc-123",
        "use_custom_source": True,
    }
    url = reverse("api-v1:projects:integrations-datadog-list", args=[project.id])

    # When
    response = admin_client.post(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert not DataDogConfiguration.objects.filter(project=project).exists()
