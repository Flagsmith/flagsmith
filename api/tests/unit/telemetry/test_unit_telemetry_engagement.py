import pytest
from freezegun import freeze_time
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from rest_framework.test import APIClient

from environments.models import Environment
from features.models import Feature
from organisations.models import (
    Organisation,
    OrganisationSubscriptionInformationCache,
    Subscription,
)
from projects.models import Project
from telemetry.engagement import log_paid_organisations_usage
from users.models import FFAdminUser

CLI_USER_AGENT = "flagsmith-cli/2.1.0 (darwin/arm64)"


@pytest.mark.saas_mode
@pytest.mark.usefixtures("engagement_cache")
@pytest.mark.parametrize(
    "headers, expected_client",
    [
        ({"User-Agent": CLI_USER_AGENT}, "cli"),
        ({"Sec-Fetch-Site": "same-site"}, "dashboard"),
        ({}, "api"),
    ],
)
def test_organisation_activity__user_reads__logs_client(
    admin_client_original: APIClient,
    admin_user: FFAdminUser,
    project: Project,
    log: StructuredLogCapture,
    headers: dict[str, str],
    expected_client: str,
) -> None:
    # Given / When
    response = admin_client_original.get(
        f"/api/v1/projects/{project.id}/features/", headers=headers
    )

    # Then
    assert response.status_code == 200
    assert [event for event in log.events if event["event"] != "request.made"] == [
        {
            "level": "info",
            "event": "organisation.active",
            "http__request__method": "GET",
            "http__route": "/api/v1/projects/{project_pk}/features/",
            "organisation__id": project.organisation_id,
            "project__id": project.id,
            "client": expected_client,
            "action": "read",
            "user__id": str(admin_user.uuid),
            "amplitude__user_id": str(admin_user.uuid),
        }
    ]


@pytest.mark.saas_mode
@pytest.mark.usefixtures("engagement_cache", "mcp_baggage")
def test_organisation_activity__mcp_reads__logs_mcp_client(
    admin_client_original: APIClient,
    project: Project,
    log: StructuredLogCapture,
) -> None:
    # Given / When
    admin_client_original.get(f"/api/v1/projects/{project.id}/features/")

    # Then
    assert [(event["event"], event.get("client")) for event in log.events] == [
        ("tool.called", None),
        ("organisation.active", "mcp"),
    ]


@pytest.mark.saas_mode
@pytest.mark.usefixtures("engagement_cache")
def test_organisation_activity__cli_updates_flag__logs_change(
    admin_client_original: APIClient,
    admin_user: FFAdminUser,
    environment: Environment,
    feature: Feature,
    log: StructuredLogCapture,
) -> None:
    # Given
    # The user belongs to several organisations, so the flag identifies which
    admin_user.add_organisation(Organisation.objects.create(name="Other"))

    # When
    response = admin_client_original.patch(
        f"/api/__future__/environments/{environment.api_key}/features/{feature.id}/",
        data={"environment_default": {"enabled": True}},
        format="json",
        headers={"User-Agent": CLI_USER_AGENT},
    )

    # Then
    assert response.status_code == 200, response.json()
    assert log.events[-1] == {
        "level": "info",
        "event": "organisation.active",
        "http__request__method": "PATCH",
        "http__route": (
            "/api/__future__/environments/{environment_key}/features/{feature_id}/"
        ),
        "organisation__id": environment.project.organisation_id,
        "project__id": environment.project_id,
        "environment__id": environment.id,
        "environment__key": environment.api_key,
        "feature__id": feature.id,
        "client": "cli",
        "action": "change",
        "user__id": str(admin_user.uuid),
        "amplitude__user_id": str(admin_user.uuid),
    }


@pytest.mark.saas_mode
@pytest.mark.usefixtures("engagement_cache")
def test_organisation_activity__organisation_api_key__logs_no_user(
    admin_master_api_key_client: APIClient,
    organisation: Organisation,
    log: StructuredLogCapture,
) -> None:
    # Given / When
    response = admin_master_api_key_client.get("/api/v1/projects/")

    # Then
    assert response.status_code == 200
    assert log.events == [
        {
            "level": "info",
            "event": "organisation.active",
            "http__request__method": "GET",
            "http__route": "/api/v1/projects/",
            "organisation__id": organisation.id,
            "client": "api",
            "action": "read",
        }
    ]


@pytest.mark.saas_mode
@pytest.mark.usefixtures("engagement_cache")
def test_organisation_activity__repeated_requests__logs_once_a_day(
    admin_client_original: APIClient,
    project: Project,
    log: StructuredLogCapture,
) -> None:
    # Given
    url = f"/api/v1/projects/{project.id}/features/"

    # When
    with freeze_time("2026-12-29T10:00:00Z"):
        admin_client_original.get(url)
        admin_client_original.get(url)
    with freeze_time("2026-12-30T09:00:00Z"):
        admin_client_original.get(url)

    # Then
    assert [event["event"] for event in log.events] == ["organisation.active"] * 2


@pytest.mark.saas_mode
@pytest.mark.usefixtures("engagement_cache")
@pytest.mark.parametrize(
    "path, expected_status",
    [
        ("/api/v1/auth/users/me/", 200),
        ("/api/v1/projects/0/features/", 404),
    ],
)
def test_organisation_activity__no_organisation_or_failed_request__logs_nothing(
    admin_client_original: APIClient,
    log: StructuredLogCapture,
    path: str,
    expected_status: int,
) -> None:
    # Given / When
    response = admin_client_original.get(path)

    # Then
    assert response.status_code == expected_status
    assert log.events == []


@pytest.mark.saas_mode
@pytest.mark.usefixtures("engagement_cache")
def test_organisation_activity__sdk_request__logs_nothing(
    api_client: APIClient,
    environment: Environment,
    log: StructuredLogCapture,
) -> None:
    # Given / When
    response = api_client.get(
        "/api/v1/flags/", headers={"X-Environment-Key": environment.api_key}
    )

    # Then
    assert response.status_code == 200
    assert not any(event["event"] == "organisation.active" for event in log.events)


def test_log_paid_organisations_usage__saas__logs_measured_paid_organisations_only(
    organisation: Organisation,
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    # Given
    mocker.patch("telemetry.engagement.is_saas", return_value=True)
    quiet_organisation = Organisation.objects.create(name="Paying, no calls")
    for paid, plan, calls in [
        (organisation, "startup-v2", 70),
        (quiet_organisation, "enterprise", 0),
    ]:
        Subscription.objects.filter(organisation=paid).update(plan=plan)
        OrganisationSubscriptionInformationCache.objects.update_or_create(
            organisation=paid,
            defaults={"api_calls_7d": calls, "api_calls_30d": calls * 4},
        )
    free_organisation = Organisation.objects.create(name="Free")
    OrganisationSubscriptionInformationCache.objects.update_or_create(
        organisation=free_organisation, defaults={"api_calls_7d": 5}
    )
    unmeasured_organisation = Organisation.objects.create(name="Paying, unmeasured")
    Subscription.objects.filter(organisation=unmeasured_organisation).update(
        plan="enterprise"
    )
    OrganisationSubscriptionInformationCache.objects.filter(
        organisation=unmeasured_organisation
    ).delete()

    # When
    log_paid_organisations_usage()

    # Then
    assert sorted(log.events, key=lambda event: event["organisation__id"]) == [
        {
            "level": "info",
            "event": "organisation.usage_measured",
            "organisation__id": organisation.id,
            "subscription__plan": "startup-v2",
            "api_calls_7d": 70,
            "api_calls_30d": 280,
        },
        {
            "level": "info",
            "event": "organisation.usage_measured",
            "organisation__id": quiet_organisation.id,
            "subscription__plan": "enterprise",
            "api_calls_7d": 0,
            "api_calls_30d": 0,
        },
    ]


@pytest.mark.django_db
def test_log_paid_organisations_usage__self_hosted__logs_nothing(
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    # Given
    mocker.patch("telemetry.engagement.is_saas", return_value=False)

    # When
    log_paid_organisations_usage()

    # Then
    assert log.events == []
