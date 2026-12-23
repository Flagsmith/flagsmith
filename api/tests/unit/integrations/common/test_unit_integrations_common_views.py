import pytest
from common.environments.permissions import VIEW_ENVIRONMENT
from common.projects.permissions import VIEW_PROJECT
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from environments.models import Environment
from integrations.amplitude.models import AmplitudeConfiguration
from integrations.datadog.models import DataDogConfiguration
from integrations.grafana.models import GrafanaOrganisationConfiguration
from integrations.webhook.models import WebhookConfiguration
from organisations.models import Organisation
from projects.models import Project
from tests.types import (
    WithEnvironmentPermissionsCallable,
    WithProjectPermissionsCallable,
)


@pytest.mark.parametrize(
    "admin, expected_api_key, expected_secret",
    [
        (False, None, None),
        (True, "amplitude-key", "webhook-secret"),
    ],
)
def test_list_environment_integrations__user_permissions__returns_secrets_to_admins_only(
    staff_client: APIClient,
    environment: Environment,
    with_environment_permissions: WithEnvironmentPermissionsCallable,
    admin: bool,
    expected_api_key: str | None,
    expected_secret: str | None,
) -> None:
    # Given
    with_environment_permissions([VIEW_ENVIRONMENT], admin=admin)  # type: ignore[call-arg]
    AmplitudeConfiguration.objects.create(
        environment=environment, api_key="amplitude-key"
    )
    WebhookConfiguration.objects.create(
        environment=environment,
        url="https://example.com/webhook",
        secret="webhook-secret",
    )

    # When
    amplitude_response = staff_client.get(
        reverse(
            "api-v1:environments:integrations-amplitude-list",
            args=[environment.api_key],
        )
    )
    webhook_response = staff_client.get(
        reverse(
            "api-v1:environments:integrations-webhook-list",
            args=[environment.api_key],
        )
    )

    # Then
    assert amplitude_response.json()[0].get("api_key") == expected_api_key
    assert webhook_response.json()[0].get("secret") == expected_secret


@pytest.mark.parametrize(
    "admin, expected_api_key",
    [(False, None), (True, "datadog-key")],
)
def test_list_project_integrations__user_permissions__returns_secrets_to_admins_only(
    staff_client: APIClient,
    project: Project,
    with_project_permissions: WithProjectPermissionsCallable,
    admin: bool,
    expected_api_key: str | None,
) -> None:
    # Given
    with_project_permissions([VIEW_PROJECT], admin=admin)  # type: ignore[call-arg]
    DataDogConfiguration.objects.create(
        project=project, base_url="https://api.datadoghq.com", api_key="datadog-key"
    )
    url = reverse("api-v1:projects:integrations-datadog-list", args=[project.id])

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()[0].get("api_key") == expected_api_key


def test_list_organisation_integrations__organisation_admin__returns_secrets(
    admin_client_original: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    GrafanaOrganisationConfiguration.objects.create(
        organisation=organisation,
        base_url="https://grafana.example.com",
        api_key="grafana-key",
    )
    url = reverse(
        "api-v1:organisations:integrations-grafana-list",
        args=[organisation.id],
    )

    # When
    response = admin_client_original.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()[0]["api_key"] == "grafana-key"
