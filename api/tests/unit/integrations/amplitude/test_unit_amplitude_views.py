import json

from django.urls import reverse
from pytest_structlog import StructuredLogCapture
from rest_framework import status
from rest_framework.test import APIClient

from environments.models import Environment
from integrations.amplitude.models import AmplitudeConfiguration
from users.models import FFAdminUser


def test_create_amplitude_config__post_valid_data__returns_created(  # type: ignore[no-untyped-def]
    admin_client: APIClient,
    environment: Environment,
    admin_user: FFAdminUser,
    log: StructuredLogCapture,
):
    # Given
    data = {"api_key": "abc-123"}

    url = reverse(
        "api-v1:environments:integrations-amplitude-list",
        args=[environment.api_key],
    )

    # When
    response = admin_client.post(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert AmplitudeConfiguration.objects.filter(environment=environment).count() == 1

    assert log.events == [
        {
            "level": "info",
            "event": "integration.created",
            "organisation__id": environment.project.organisation_id,
            "project__id": environment.project_id,
            "environment__id": environment.id,
            "environment__key": environment.api_key,
            "integration__type": "amplitude",
            "http__request__method": "POST",
            "http__route": "/api/v1/environments/{environment_api_key}/integrations/amplitude/",
            "user__id": str(admin_user.uuid),
        }
    ]


def test_create_amplitude_config__duplicate_config__returns_bad_request(
    admin_client: APIClient,
    environment: Environment,
) -> None:
    # Given
    config = AmplitudeConfiguration.objects.create(
        api_key="api_123", environment=environment
    )
    data = {"api_key": config.api_key}

    url = reverse(
        "api-v1:environments:integrations-amplitude-list",
        args=[environment.api_key],
    )

    # When
    response = admin_client.post(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert AmplitudeConfiguration.objects.filter(environment=environment).count() == 1


def test_update_amplitude_config__put_valid_data__returns_ok(
    admin_client: APIClient,
    environment: Environment,
) -> None:
    # Given
    config = AmplitudeConfiguration.objects.create(
        api_key="api_123", environment=environment
    )

    api_key_updated = "new api"
    data = {"api_key": api_key_updated}

    # When
    url = reverse(
        "api-v1:environments:integrations-amplitude-detail",
        args=[environment.api_key, config.id],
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


def test_list_amplitude_config__config_exists__returns_config_list(
    admin_client: APIClient,
    environment: Environment,
) -> None:
    # Given
    config = AmplitudeConfiguration.objects.create(
        api_key="api_123", environment=environment
    )

    url = reverse(
        "api-v1:environments:integrations-amplitude-list",
        args=[environment.api_key],
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    expected_response = {
        "id": config.id,
        "api_key": config.api_key,
        "base_url": config.base_url,
    }

    assert response.data == [expected_response]


def test_delete_amplitude_config__config_exists__returns_no_content(
    admin_client: APIClient,
    environment: Environment,
) -> None:
    # Given
    config = AmplitudeConfiguration.objects.create(
        api_key="api_123", environment=environment
    )

    # When
    url = reverse(
        "api-v1:environments:integrations-amplitude-detail",
        args=[environment.api_key, config.id],
    )
    response = admin_client.delete(url)

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not AmplitudeConfiguration.objects.filter(environment=environment).exists()


def test_create_amplitude_integration__valid_api_key__returns_created(  # type: ignore[no-untyped-def]
    environment, admin_client
):
    # Given
    url = reverse(
        "api-v1:environments:integrations-amplitude-list", args=[environment.api_key]
    )

    # When
    response = admin_client.post(
        path=url,
        data=json.dumps({"api_key": "some-key"}),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED


def test_create_amplitude_integration__deleted_integration_exists__returns_created(  # type: ignore[no-untyped-def]
    environment, admin_client, deleted_amplitude_integration
):
    # Given
    url = reverse(
        "api-v1:environments:integrations-amplitude-list", args=[environment.api_key]
    )

    # When
    response = admin_client.post(
        path=url,
        data=json.dumps({"api_key": "some-key"}),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
