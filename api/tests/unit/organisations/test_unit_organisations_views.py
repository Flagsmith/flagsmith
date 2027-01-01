import json
from datetime import datetime, timedelta
from datetime import timezone as dttz
from typing import Type
from unittest import mock
from unittest.mock import MagicMock

import pytest
from _pytest.logging import LogCaptureFixture
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.db.models import Model
from django.urls import reverse
from django.utils import timezone
from freezegun import freeze_time
from pytest_django.fixtures import SettingsWrapper
from pytest_lazy_fixtures import lf as lazy_fixture
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from pytz import UTC
from rest_framework import status
from rest_framework.test import (  # type: ignore[attr-defined]
    APIClient,
    override_settings,
)

from api_keys.models import MasterAPIKey
from environments.models import Environment
from environments.permissions.models import UserEnvironmentPermission
from features.models import Feature
from features.versioning.constants import DEFAULT_VERSION_LIMIT_DAYS
from integrations.lead_tracking.hubspot.constants import HUBSPOT_COOKIE_NAME
from organisations.chargebee.metadata import ChargebeeObjMetadata
from organisations.invites.models import Invite
from organisations.models import (
    APILimitAccessBlock,
    Organisation,
    OrganisationAPIUsageNotification,
    OrganisationRole,
    OrganisationSubscriptionInformationCache,
    OrganisationWebhook,
    Subscription,
)
from organisations.permissions.models import UserOrganisationPermission
from organisations.permissions.permissions import CREATE_PROJECT
from organisations.subscriptions.constants import (
    CHARGEBEE,
    FREE_PLAN_ID,
    MAX_API_CALLS_IN_FREE_PLAN,
    MAX_SEATS_IN_FREE_PLAN,
    SUBSCRIPTION_BILLING_STATUS_ACTIVE,
    SUBSCRIPTION_BILLING_STATUS_DUNNING,
)
from projects.models import Project, UserProjectPermission
from segments.models import Segment
from tests.types import (
    WithOrganisationPermissionsCallable,
)
from users.models import (
    FFAdminUser,
    HubspotTracker,
    UserPermissionGroup,
    UserPermissionGroupMembership,
)

User = get_user_model()


def test_list_organisations__authenticated_user__returns_organisation_list(
    staff_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given / When
    response = staff_client.get("/api/v1/organisations/")

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert "count" in response.data and response.data["count"] == 1
    assert response.data["results"][0]["role"] == "USER"
    assert response.data["results"][0]["name"] == organisation.name


def test_get_by_uuid__valid_organisation__returns_organisation(
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    url = reverse(
        "api-v1:organisations:organisation-get-by-uuid",
        args=[organisation.uuid],
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["uuid"] == str(organisation.uuid)


def test_get_by_uuid__organisation_not_belonging_to_user__returns_404(
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    different_org = Organisation.objects.create(name="Different org")
    url = reverse(
        "api-v1:organisations:organisation-get-by-uuid",
        args=[different_org.uuid],
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_create_organisation__non_superuser_default_settings__returns_201(
    staff_client: APIClient,
    staff_user: FFAdminUser,
    log: StructuredLogCapture,
) -> None:
    # Given
    org_name = "Test create org"
    webhook_notification_email = "test@email.com"
    url = reverse("api-v1:organisations:organisation-list")
    data = {
        "name": org_name,
        "webhook_notification_email": webhook_notification_email,
        HUBSPOT_COOKIE_NAME: "test_cookie_tracker",
    }

    assert not HubspotTracker.objects.filter(user=staff_user).exists()

    # When
    response = staff_client.post(url, data=data)

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert (
        Organisation.objects.get(name=org_name).webhook_notification_email
        == webhook_notification_email
    )
    organisation = Organisation.objects.get(name=org_name)
    assert log.events == [
        {
            "level": "info",
            "event": "organisation.created",
            "organisation__id": organisation.id,
            "amplitude__user_id": str(staff_user.uuid),
            "user__organisations__count": 1,
            "amplitude__group_properties__plan": "free",
            "http__request__method": "POST",
            "http__route": "/api/v1/organisations/",
            "user__id": str(staff_user.uuid),
        }
    ]


def test_create_organisation__user_has_inactive_membership__logs_active_organisations_count(
    staff_client: APIClient,
    staff_user: FFAdminUser,
    log: StructuredLogCapture,
) -> None:
    # Given
    former_organisation = Organisation.objects.create(name="Former organisation")
    staff_user.add_organisation(former_organisation)
    staff_user.set_organisation_membership_active(former_organisation, False)
    url = reverse("api-v1:organisations:organisation-list")

    # When
    response = staff_client.post(url, data={"name": "New organisation"})

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    organisation = Organisation.objects.get(name="New organisation")
    assert log.events == [
        {
            "level": "info",
            "event": "organisation.created",
            "organisation__id": organisation.id,
            "amplitude__user_id": str(staff_user.uuid),
            "user__organisations__count": 1,
            "amplitude__group_properties__plan": "free",
            "http__request__method": "POST",
            "http__route": "/api/v1/organisations/",
            "user__id": str(staff_user.uuid),
        }
    ]


def test_create_organisation__colliding_hubspot_cookie__ignores_cookie(
    staff_client: APIClient,
    staff_user: FFAdminUser,
    admin_user: FFAdminUser,
) -> None:
    # Given
    org_name = "Test create org"
    webhook_notification_email = "test@email.com"
    url = reverse("api-v1:organisations:organisation-list")
    colliding_cookie = "test_cookie_tracker"
    HubspotTracker.objects.create(
        user=admin_user,
        hubspot_cookie=colliding_cookie,
    )
    data = {
        "name": org_name,
        "webhook_notification_email": webhook_notification_email,
        HUBSPOT_COOKIE_NAME: colliding_cookie,
    }

    assert not HubspotTracker.objects.filter(user=staff_user).exists()

    # When
    response = staff_client.post(url, data=data)

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert (
        Organisation.objects.get(name=org_name).webhook_notification_email
        == webhook_notification_email
    )
    assert not HubspotTracker.objects.filter(user=staff_user).exists()


@override_settings(RESTRICT_ORG_CREATE_TO_SUPERUSERS=True)  # type: ignore[misc]
def test_create_organisation__restrict_to_superusers_enabled__returns_403(
    staff_client: APIClient,
) -> None:
    # Given
    org_name = "Test create org"
    url = reverse("api-v1:organisations:organisation-list")
    data = {
        "name": org_name,
    }

    # When
    response = staff_client.post(url, data=data)
    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert (
        "You do not have permission to perform this action."
        == response.json()["detail"]
    )


def test_create_organisation__no_name_provided__logs_create_failed(
    admin_client: APIClient,
    admin_user: FFAdminUser,
    log: StructuredLogCapture,
) -> None:
    # Given / When
    response = admin_client.post("/api/v1/organisations/", data={})

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == {"name": ["This field is required."]}

    assert log.events == [
        {
            "level": "info",
            "event": "resource.create_failed",
            "resource__type": "organisation",
            "reason": "required",
            "field": "name",
            "http__request__method": "POST",
            "http__route": "/api/v1/organisations/",
            "user__id": str(admin_user.uuid),
        }
    ]


def test_create_organisation__saml_user__returns_403(
    mocker: MockerFixture,
    staff_client: APIClient,
    staff_user: FFAdminUser,
) -> None:
    # Given
    mock_user = mocker.Mock(wraps=staff_user)
    mock_user.saml_user = mocker.Mock()
    mocker.patch(
        "organisations.permissions.permissions.Request.user",
        new_callable=mocker.PropertyMock,
        return_value=mock_user,
    )

    # When
    response = staff_client.post(
        reverse("api-v1:organisations:organisation-list"),
        data={"name": "Yet Another Org"},
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert response.json()["detail"] == (
        "Users with SAML authentication cannot create organisations."
    )


@pytest.mark.parametrize(
    "client",
    [lazy_fixture("admin_master_api_key_client"), lazy_fixture("admin_client")],
)
def test_update_organisation__valid_data__returns_200(
    client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    new_organisation_name = "new test org"
    url = reverse("api-v1:organisations:organisation-detail", args=[organisation.pk])
    data = {"name": new_organisation_name, "restrict_project_create_to_admin": True}

    # When
    response = client.put(url, data=data)

    # Then
    organisation.refresh_from_db()
    assert response.status_code == status.HTTP_200_OK
    assert organisation.name == new_organisation_name
    assert organisation.restrict_project_create_to_admin is True


@pytest.mark.parametrize("has_api_limit_access_block", [True, False])
def test_get_organisation__api_limit_access_block__returns_expected_state(
    admin_client: APIClient,
    organisation: Organisation,
    has_api_limit_access_block: bool,
) -> None:
    # Given
    if has_api_limit_access_block:
        APILimitAccessBlock.objects.create(organisation=organisation)
    url = reverse("api-v1:organisations:organisation-detail", args=[organisation.pk])

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["api_limit_access_blocked"] is has_api_limit_access_block


@pytest.mark.parametrize(
    "current_billing_term_starts_at, current_billing_term_ends_at, has_billing_periods",
    [
        (None, None, False),
        (timezone.now() - timedelta(days=5), timezone.now() + timedelta(days=5), True),
        (timezone.now() - timedelta(days=5), timezone.now() - timedelta(days=1), False),
    ],
)
def test_list_organisations__with_billing_periods__returns_expected_subscription_metadata(
    organisation: Organisation,
    admin_client: APIClient,
    current_billing_term_starts_at: datetime,
    current_billing_term_ends_at: datetime,
    has_billing_periods: bool,
) -> None:
    # Given
    OrganisationSubscriptionInformationCache.objects.create(
        organisation=organisation,
        current_billing_term_starts_at=current_billing_term_starts_at,
        current_billing_term_ends_at=current_billing_term_ends_at,
    )

    # When
    response = admin_client.get("/api/v1/organisations/")

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert (
        response.data["results"][0]["subscription"]["has_active_billing_periods"]
        == has_billing_periods
    )


def test_invite_users__valid_email__creates_invite(
    settings: SettingsWrapper,
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["invite"] = None

    url = reverse("api-v1:organisations:organisation-invite", args=[organisation.pk])
    data = {"emails": ["test@example.com"]}

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert Invite.objects.filter(email="test@example.com").exists()


def test_invite_users__duplicate_invite__returns_400(
    settings: SettingsWrapper,
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["invite"] = None

    email = "test_2@example.com"
    data = {"emails": [email]}
    url = reverse("api-v1:organisations:organisation-invite", args=[organisation.pk])

    # When
    response_success = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )
    response_fail = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response_success.status_code == status.HTTP_201_CREATED
    assert response_fail.status_code == status.HTTP_400_BAD_REQUEST
    assert Invite.objects.filter(email=email, organisation=organisation).count() == 1


def test_organisation_invite__non_admin__return_expected(
    settings: SettingsWrapper,
    staff_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["invite"] = None

    email = "test_2@example.com"
    data = {"invites": [{"email": email, "role": "ADMIN"}]}
    url = reverse("api-v1:organisations:organisation-invite", args=[organisation.pk])

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert not Invite.objects.filter(email=email, organisation=organisation).exists()


def test_list_and_resend_invites__existing_invites__returns_200(
    settings: SettingsWrapper,
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["invite"] = None

    invite_1 = Invite.objects.create(
        email="test_1@example.com", organisation=organisation
    )
    Invite.objects.create(email="test_2@example.com", organisation=organisation)

    # When
    invite_list_response = admin_client.get(
        "/api/v1/organisations/%s/invites/" % organisation.id
    )
    invite_resend_response = admin_client.post(
        "/api/v1/organisations/%s/invites/%s/resend/" % (organisation.id, invite_1.id)
    )

    # Then
    assert invite_list_response.status_code == status.HTTP_200_OK
    assert invite_resend_response.status_code == status.HTTP_200_OK


def test_remove_user__user_in_group__removes_from_group(
    organisation: Organisation,
    admin_client: APIClient,
    admin_user: FFAdminUser,
    staff_user: FFAdminUser,
) -> None:
    # Given
    group = UserPermissionGroup.objects.create(
        name="Test Group", organisation=organisation
    )
    # Add users to the group
    group.users.add(staff_user)
    group.users.add(admin_user)
    url = reverse(
        "api-v1:organisations:organisation-remove-users", args=[organisation.pk]
    )

    data = [{"id": staff_user.pk}]

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert organisation not in staff_user.organisations.all()
    assert group not in staff_user.permission_groups.all()
    # Test that other users are still part of the group
    assert group in admin_user.permission_groups.all()


def test_remove_user__user_with_project_and_environment_permissions__removes_all_permissions(
    organisation: Organisation,
    admin_client: APIClient,
    admin_user: FFAdminUser,
) -> None:
    # Given
    project_name = "org_remove_test"
    project_create_url = reverse("api-v1:projects:project-list")
    data = {"name": project_name, "organisation": organisation.id}

    response = admin_client.post(project_create_url, data=data)
    project_id = response.data["id"]

    # Next, let's create an environment
    url = reverse("api-v1:environments:environment-list")
    data = {"name": "Test environment", "project": project_id}
    response = admin_client.post(url, data=data)
    environment_id = response.data["id"]

    url = reverse(
        "api-v1:organisations:organisation-remove-users", args=[organisation.pk]
    )

    data = [{"id": admin_user.id}]  # type: ignore[assignment]

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert (
        UserProjectPermission.objects.filter(
            project__id=project_id, user=admin_user
        ).count()
        == 0
    )
    assert (
        UserEnvironmentPermission.objects.filter(
            user=admin_user, environment__id=environment_id
        ).count()
        == 0
    )


def test_invite_user__as_admin_role__creates_admin_invite(
    settings: SettingsWrapper,
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["invite"] = None

    url = reverse("api-v1:organisations:organisation-invite", args=[organisation.pk])
    invited_email = "test@example.com"

    data = {"invites": [{"email": invited_email, "role": OrganisationRole.ADMIN.name}]}

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED, response.json()

    assert Invite.objects.filter(email=invited_email).exists()
    assert Invite.objects.get(email=invited_email).role == OrganisationRole.ADMIN.name


def test_invite_user__as_user_role__creates_user_invite(
    settings: SettingsWrapper,
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["invite"] = None

    url = reverse("api-v1:organisations:organisation-invite", args=[organisation.pk])
    invited_email = "test@example.com"

    data = {"invites": [{"email": invited_email, "role": OrganisationRole.USER.name}]}

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED, response.json()

    # and
    assert Invite.objects.filter(email=invited_email).exists()
    assert Invite.objects.get(email=invited_email).role == OrganisationRole.USER.name


@pytest.mark.parametrize(
    "client",
    [lazy_fixture("admin_master_api_key_client"), lazy_fixture("staff_client")],
)
def test_list_projects__valid_organisation__returns_projects(
    organisation: Organisation,
    client: APIClient,
    project: Project,
) -> None:
    # Given
    url = reverse("api-v1:organisations:organisation-projects", args=[organisation.pk])

    # When
    response = client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.data[0]["uuid"] == str(project.uuid)
    assert response.data[0]["name"] == project.name


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_usage__valid_organisation__queries_influx(
    mock_influxdb_client: MagicMock,
    organisation: Organisation,
    admin_client: APIClient,
) -> None:
    # Given
    url = reverse("api-v1:organisations:organisation-usage", args=[organisation.pk])

    influx_org = settings.INFLUXDB_ORG
    read_bucket = settings.INFLUXDB_BUCKET + "_downsampled_15m"
    expected_query = (
        (
            f'from(bucket:"{read_bucket}") '
            "|> range(start: 2022-12-20T09:09:47.325132+00:00, stop: 2023-01-19T09:09:47.325132+00:00) "
            '|> filter(fn:(r) => r._measurement == "api_call")         '
            '|> filter(fn: (r) => r["_field"] == "request_count")         '
            f'|> filter(fn: (r) => r["organisation_id"] == "{organisation.id}") '
            '|> drop(columns: ["organisation", "project", "project_id", '
            '"environment", "environment_id"])'
            "|> sum()"
        )
        .replace(" ", "")
        .replace("\n", "")
    )

    # When
    response = admin_client.get(url, content_type="application/json")

    # Then
    assert response.status_code == status.HTTP_200_OK
    mock_influxdb_client.query_api.return_value.query.assert_called_once()

    call = mock_influxdb_client.query_api.return_value.query.mock_calls[0]
    assert call[2]["org"] == influx_org
    assert call[2]["query"].replace(" ", "").replace("\n", "") == expected_query


@mock.patch("organisations.serializers.get_subscription_data_from_hosted_page")
def test_update_subscription__valid_hosted_page__updates_from_chargebee(
    mock_get_subscription_data: MagicMock,
    settings: SettingsWrapper,
    organisation: Organisation,
    admin_client: APIClient,
    admin_user: FFAdminUser,
    log: StructuredLogCapture,
) -> None:
    settings.ENABLE_CHARGEBEE = True

    # Given
    url = reverse(
        "api-v1:organisations:organisation-update-subscription",
        args=[organisation.pk],
    )

    hosted_page_id = "some-id"
    data = {"hosted_page_id": hosted_page_id}

    customer_id = "customer-id"

    subscription_id = "subscription-id"
    mock_get_subscription_data.return_value = {
        "subscription_id": subscription_id,
        "plan": "plan-id",
        "max_seats": 3,
        "subscription_date": datetime.now(tz=UTC),
        "customer_id": customer_id,
    }

    # When
    response = admin_client.post(url, data=data)

    # Then
    assert response.status_code == status.HTTP_200_OK

    organisation.refresh_from_db()
    mock_get_subscription_data.assert_called_with(hosted_page_id=hosted_page_id)

    assert organisation.has_paid_subscription()
    assert organisation.subscription.subscription_id == subscription_id
    assert organisation.subscription.customer_id == customer_id
    assert log.events == [
        {
            "level": "info",
            "event": "checkout.completed",
            "organisation__id": organisation.id,
            "amplitude__user_id": str(admin_user.uuid),
            "subscription__plan": "plan-id",
            "amplitude__group_properties__plan": "plan-id",
            "http__request__method": "POST",
            "http__route": "/api/v1/organisations/{id}/update-subscription/",
            "user__id": str(admin_user.uuid),
        }
    ]


@pytest.mark.parametrize(
    "client",
    [lazy_fixture("admin_master_api_key_client"), lazy_fixture("admin_client")],
)
def test_delete_organisation__with_related_objects__soft_deletes(
    organisation: Organisation,
    client: APIClient,
    project: Project,
    environment: Environment,
    feature: Feature,
    segment: Segment,
) -> None:
    # Given
    url = reverse("api-v1:organisations:organisation-detail", args=[organisation.id])

    # When
    response = client.delete(url)

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT

    # Assure models are not actually deleted but soft deleted or
    # related to a soft deleted object.
    organisation.refresh_from_db()
    assert organisation.id
    assert organisation.deleted_at is not None

    project.refresh_from_db()
    assert project.id
    environment.refresh_from_db()
    assert environment.id
    feature.refresh_from_db()
    assert feature.id
    segment.refresh_from_db()
    assert segment.id


@mock.patch("organisations.serializers.get_hosted_page_url_for_subscription_upgrade")
def test_get_hosted_page_url__valid_subscription__returns_upgrade_url(
    mock_get_hosted_page_url: MagicMock,
    organisation: Organisation,
    admin_client: APIClient,
    subscription: Subscription,
) -> None:
    # Given
    subscription.subscription_id = "sub-id"
    subscription.save()

    url = reverse(
        "api-v1:organisations:organisation-get-hosted-page-url-for-subscription-upgrade",
        args=[organisation.id],
    )

    expected_url = "https://some.url.com/hosted/page"
    mock_get_hosted_page_url.return_value = expected_url

    plan_id = "plan-id"

    # When
    response = admin_client.post(
        url, data=json.dumps({"plan_id": plan_id}), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.data["url"] == expected_url
    mock_get_hosted_page_url.assert_called_once_with(
        subscription_id=subscription.subscription_id, plan_id=plan_id
    )


def test_get_organisation_permissions__authenticated_user__returns_permissions(
    staff_client: APIClient,
) -> None:
    # Given
    url = reverse("api-v1:organisations:organisation-permissions")

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) == 2


def test_get_my_permissions__non_admin_user__returns_user_permissions(
    organisation: Organisation,
    staff_client: APIClient,
    staff_user: FFAdminUser,
) -> None:
    # Given
    user_permission = UserOrganisationPermission.objects.create(
        user=staff_user, organisation=organisation
    )
    user_permission.add_permission(CREATE_PROJECT)

    url = reverse(
        "api-v1:organisations:organisation-my-permissions", args=[organisation.id]
    )

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.data["permissions"] == [CREATE_PROJECT]
    assert response.data["admin"] is False


def test_get_my_permissions__admin_user__returns_admin_true(
    organisation: Organisation,
    admin_client: APIClient,
) -> None:
    # Given
    url = reverse(
        "api-v1:organisations:organisation-my-permissions", args=[organisation.id]
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.data["permissions"] == []
    assert response.data["admin"] is True


@pytest.mark.parametrize("subscription_status", ("active", "in_trial"))
@mock.patch("organisations.chargebee.webhook_handlers.extract_subscription_metadata")
def test_chargebee_webhook__active_or_trial_subscription__updates_cache(
    mock_extract_subscription_metadata: MagicMock,
    staff_user: FFAdminUser,
    staff_client: APIClient,
    subscription: Subscription,
    subscription_status: str,
    log: StructuredLogCapture,
) -> None:
    # Given
    seats = 3
    api_calls = 100
    mock_extract_subscription_metadata.return_value = ChargebeeObjMetadata(
        seats=seats,
        api_calls=api_calls,
        projects=None,
        chargebee_email=staff_user.email,
    )
    subscription.subscription_id = "subscription-id"
    subscription.save()
    previous_plan = subscription.plan
    data = {
        "content": {
            "subscription": {
                "status": subscription_status,
                "id": subscription.subscription_id,
                "current_term_start": 1699630389,
                "current_term_end": 1702222389,
            },
            "customer": {"email": staff_user.email},
        }
    }

    url = reverse("api-v1:chargebee-webhook")
    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK

    subscription.refresh_from_db()
    subscription_cache = OrganisationSubscriptionInformationCache.objects.get(
        organisation=subscription.organisation
    )
    assert subscription_cache.current_billing_term_ends_at == datetime(
        2023,
        12,
        10,
        15,
        33,
        9,
        tzinfo=dttz.utc,
    )
    assert subscription_cache.current_billing_term_starts_at == datetime(
        2023,
        11,
        10,
        15,
        33,
        9,
        tzinfo=dttz.utc,
    )
    assert subscription_cache.allowed_projects is None
    assert subscription_cache.allowed_30d_api_calls == api_calls
    assert subscription_cache.allowed_seats == seats
    assert log.events == [
        {
            "level": "info",
            "event": "subscription.updated",
            "organisation__id": subscription.organisation_id,
            "chargebee__event_type": None,
            "subscription__status": subscription_status,
            "subscription__plan": subscription.plan,
            "subscription__previous_plan": previous_plan,
            "subscription__cancel_reason": None,
            "subscription__cancel_reason_code": None,
            "amplitude__group_properties__plan": subscription.plan,
            "amplitude__group_properties__subscription_status": subscription_status,
            "http__request__method": "POST",
            "http__route": "/api/v1/cb-webhook/",
            "user__id": str(staff_user.uuid),
        }
    ]


def test_chargebee_webhook__paused_subscription__records_status_without_changes(
    subscription: Subscription,
    staff_user: FFAdminUser,
    staff_client: APIClient,
    log: StructuredLogCapture,
) -> None:
    # Given
    subscription.subscription_id = "subscription-id"
    subscription.save()
    previous_plan = subscription.plan
    data = {
        "event_type": "subscription_paused",
        "content": {
            "subscription": {
                "status": "paused",
                "id": subscription.subscription_id,
            },
            "customer": {"email": staff_user.email},
        },
    }
    url = reverse("api-v1:chargebee-webhook")

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    subscription.refresh_from_db()
    assert subscription.plan == previous_plan
    assert subscription.cancellation_date is None
    assert not OrganisationSubscriptionInformationCache.objects.filter(
        organisation=subscription.organisation, chargebee_updated_at__isnull=False
    ).exists()
    assert log.events == [
        {
            "level": "info",
            "event": "subscription.updated",
            "organisation__id": subscription.organisation_id,
            "chargebee__event_type": "subscription_paused",
            "subscription__status": "paused",
            "subscription__plan": previous_plan,
            "subscription__previous_plan": previous_plan,
            "subscription__cancel_reason": None,
            "subscription__cancel_reason_code": None,
            "amplitude__group_properties__plan": previous_plan,
            "amplitude__group_properties__subscription_status": "paused",
            "http__request__method": "POST",
            "http__route": "/api/v1/cb-webhook/",
            "user__id": str(staff_user.uuid),
        }
    ]


@mock.patch("organisations.models.cancel_chargebee_subscription")
def test_chargebee_webhook__non_renewing_subscription__sets_cancellation_date_and_sends_alert(
    mocked_cancel_chargebee_subscription: MagicMock,
    subscription: Subscription,
    staff_user: FFAdminUser,
    staff_client: APIClient,
    settings: SettingsWrapper,
    log: StructuredLogCapture,
) -> None:
    # Given
    cancellation_date = datetime.now(tz=UTC) + timedelta(days=1)
    current_term_end = int(datetime.timestamp(cancellation_date))
    subscription.subscription_id = "subscription-id"
    subscription.save()
    previous_plan = subscription.plan

    data = {
        "content": {
            "subscription": {
                "status": "non_renewing",
                "id": subscription.subscription_id,
                "current_term_end": current_term_end,
            },
            "customer": {"email": staff_user.email},
        }
    }
    url = reverse("api-v1:chargebee-webhook")

    settings.ORG_SUBSCRIPTION_CANCELLED_ALERT_RECIPIENT_LIST = ["foo@bar.com"]

    # When
    staff_client.post(url, data=json.dumps(data), content_type="application/json")

    # Then
    subscription.refresh_from_db()
    assert subscription.cancellation_date == datetime.utcfromtimestamp(
        current_term_end
    ).replace(tzinfo=dttz.utc)

    # and
    assert len(mail.outbox) == 1
    mocked_cancel_chargebee_subscription.assert_not_called()
    assert log.events == [
        {
            "level": "info",
            "event": "subscription.updated",
            "organisation__id": subscription.organisation_id,
            "chargebee__event_type": None,
            "subscription__status": "non_renewing",
            "subscription__plan": subscription.plan,
            "subscription__previous_plan": previous_plan,
            "subscription__cancel_reason": None,
            "subscription__cancel_reason_code": None,
            "amplitude__group_properties__plan": subscription.plan,
            "amplitude__group_properties__subscription_status": "non_renewing",
            "http__request__method": "POST",
            "http__route": "/api/v1/cb-webhook/",
            "user__id": str(staff_user.uuid),
        }
    ]


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
@mock.patch("organisations.models.cancel_chargebee_subscription")
def test_chargebee_webhook__non_renewing_missing_term_end__reverts_to_free_plan(
    mocked_cancel_chargebee_subscription: MagicMock,
    chargebee_subscription: Subscription,
    staff_user: FFAdminUser,
    staff_client: APIClient,
    settings: SettingsWrapper,
    log: StructuredLogCapture,
) -> None:
    # Given
    previous_plan = chargebee_subscription.plan
    data = {
        "content": {
            "subscription": {
                "status": "non_renewing",
                "id": chargebee_subscription.subscription_id,
                # Note the missing current_term_end field.
            },
            "customer": {"email": staff_user.email},
        }
    }
    url = reverse("api-v1:chargebee-webhook")

    settings.ORG_SUBSCRIPTION_CANCELLED_ALERT_RECIPIENT_LIST = ["foo@bar.com"]

    # When
    staff_client.post(url, data=json.dumps(data), content_type="application/json")

    # Then
    chargebee_subscription.refresh_from_db()
    # Cancellation date is set to None because the missing current_term_end field
    # means that the cancellation is processed immediately and the subscription
    # reverts to being a free plan, so there's no more cancelation date set.
    assert chargebee_subscription.cancellation_date is None
    assert chargebee_subscription.plan == FREE_PLAN_ID
    assert len(mail.outbox) == 1
    mocked_cancel_chargebee_subscription.assert_not_called()
    assert log.events == [
        {
            "level": "info",
            "event": "subscription.updated",
            "organisation__id": chargebee_subscription.organisation_id,
            "chargebee__event_type": None,
            "subscription__status": "non_renewing",
            "subscription__plan": FREE_PLAN_ID,
            "subscription__previous_plan": previous_plan,
            "subscription__cancel_reason": None,
            "subscription__cancel_reason_code": None,
            "amplitude__group_properties__plan": FREE_PLAN_ID,
            "amplitude__group_properties__subscription_status": "non_renewing",
            "http__request__method": "POST",
            "http__route": "/api/v1/cb-webhook/",
            "user__id": str(staff_user.uuid),
        }
    ]


def test_chargebee_webhook__cancelled_subscription__sets_cancellation_date_and_sends_alert(
    subscription: Subscription,
    staff_user: FFAdminUser,
    staff_client: APIClient,
    settings: SettingsWrapper,
    log: StructuredLogCapture,
) -> None:
    # Given
    cancellation_date = datetime.now(tz=UTC) + timedelta(days=1)
    current_term_end = int(datetime.timestamp(cancellation_date))
    subscription.subscription_id = "subscription-id"
    subscription.save()
    previous_plan = subscription.plan
    data = {
        "event_type": "subscription_cancelled",
        "content": {
            "subscription": {
                "status": "cancelled",
                "id": subscription.subscription_id,
                "current_term_end": current_term_end,
                "cancel_reason": "not_paid",
                "cancel_reason_code": "Too expensive",
            },
            "customer": {"email": staff_user.email},
        },
    }
    url = reverse("api-v1:chargebee-webhook")

    settings.ORG_SUBSCRIPTION_CANCELLED_ALERT_RECIPIENT_LIST = ["foo@bar.com"]

    # When
    staff_client.post(url, data=json.dumps(data), content_type="application/json")

    # Then
    subscription.refresh_from_db()
    assert subscription.cancellation_date == datetime.utcfromtimestamp(
        current_term_end
    ).replace(tzinfo=dttz.utc)

    # and
    assert len(mail.outbox) == 1
    assert log.events == [
        {
            "level": "info",
            "event": "subscription.updated",
            "organisation__id": subscription.organisation_id,
            "chargebee__event_type": "subscription_cancelled",
            "subscription__status": "cancelled",
            "subscription__plan": subscription.plan,
            "subscription__previous_plan": previous_plan,
            "subscription__cancel_reason": "not_paid",
            "subscription__cancel_reason_code": "Too expensive",
            "amplitude__group_properties__plan": subscription.plan,
            "amplitude__group_properties__subscription_status": "cancelled",
            "http__request__method": "POST",
            "http__route": "/api/v1/cb-webhook/",
            "user__id": str(staff_user.uuid),
        }
    ]


@mock.patch("organisations.chargebee.webhook_handlers.extract_subscription_metadata")
def test_chargebee_webhook__cancelled_subscription_renewed__clears_cancellation_date(
    mock_extract_subscription_metadata: MagicMock,
    subscription: Subscription,
    staff_user: FFAdminUser,
    staff_client: APIClient,
    log: StructuredLogCapture,
) -> None:
    # Given
    subscription.cancellation_date = datetime.now(tz=UTC) - timedelta(days=1)
    subscription.subscription_id = "subscription-id"
    subscription.save()
    previous_plan = subscription.plan
    mail.outbox.clear()

    mock_extract_subscription_metadata.return_value = ChargebeeObjMetadata(
        seats=3,
        api_calls=100,
        projects=1,
        chargebee_email=staff_user.email,
    )
    data = {
        "content": {
            "subscription": {
                "status": "active",
                "id": subscription.subscription_id,
            },
            "customer": {"email": staff_user.email},
        }
    }
    url = reverse("api-v1:chargebee-webhook")
    # When
    staff_client.post(url, data=json.dumps(data), content_type="application/json")

    # Then
    subscription.refresh_from_db()
    assert subscription.cancellation_date is None

    # and
    assert not mail.outbox
    assert log.events == [
        {
            "level": "info",
            "event": "subscription.updated",
            "organisation__id": subscription.organisation_id,
            "chargebee__event_type": None,
            "subscription__status": "active",
            "subscription__plan": subscription.plan,
            "subscription__previous_plan": previous_plan,
            "subscription__cancel_reason": None,
            "subscription__cancel_reason_code": None,
            "amplitude__group_properties__plan": subscription.plan,
            "amplitude__group_properties__subscription_status": "active",
            "http__request__method": "POST",
            "http__route": "/api/v1/cb-webhook/",
            "user__id": str(staff_user.uuid),
        }
    ]


def test_chargebee_webhook__unknown_subscription_id__returns_200_and_logs_warning(
    api_client: APIClient, caplog: LogCaptureFixture, django_user_model: Type[Model]
) -> None:
    # Given
    subscription_id = "some-random-id"
    cb_user = django_user_model.objects.create(email="test@example.com", is_staff=True)  # type: ignore[attr-defined]
    api_client.force_authenticate(cb_user)

    data = {
        "content": {
            "subscription": {"status": "active", "id": subscription_id},
            "customer": {"email": cb_user.email},
        }
    }
    url = reverse("api-v1:chargebee-webhook")

    # When
    res = api_client.post(url, data=json.dumps(data), content_type="application/json")

    # Then
    assert res.status_code == status.HTTP_200_OK

    assert len(caplog.records) == 1
    assert caplog.record_tuples[0] == (
        "organisations.chargebee.webhook_handlers",
        30,
        f"Couldn't get unique subscription for ChargeBee id {subscription_id}",
    )


def test_create_webhook__valid_url__returns_201(
    admin_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    valid_webhook_url = "http://my.webhook.com/webhooks"
    data = {"url": valid_webhook_url}
    url = reverse(
        "api-v1:organisations:organisation-webhooks-list",
        args=[organisation.id],
    )
    # When
    response = admin_client.post(url, data=data)

    # Then
    assert response.status_code == status.HTTP_201_CREATED


def test_update_webhook__with_secret__updates_secret(
    organisation: Organisation,
    admin_client: APIClient,
) -> None:
    # Given
    valid_webhook_url = "http://my.webhook.com/webhooks"
    webhook = OrganisationWebhook.objects.create(
        url=valid_webhook_url, organisation=organisation
    )
    url = reverse(
        "api-v1:organisations:organisation-webhooks-detail",
        args=[organisation.id, webhook.id],
    )
    data = {"secret": "random_key"}

    # When
    res = admin_client.patch(
        url, data=json.dumps(data), content_type="application/json"
    )
    # Then
    assert res.status_code == status.HTTP_200_OK
    assert res.json()["secret"] == data["secret"]

    # and
    webhook.refresh_from_db()
    assert webhook.secret == data["secret"]


def test_get_subscription_metadata__cache_exists__returns_cached_data(
    organisation: Organisation,
    admin_client: APIClient,
    chargebee_subscription: Subscription,
    mocker: MagicMock,
) -> None:
    # Given
    expected_seats = 10
    expected_projects = 3
    expected_api_calls = 100
    expected_chargebee_email = "test@example.com"

    expected_feature_history_visibility_days = 30
    expected_audit_log_visibility_days = 30

    chargebee_subscription.plan = "scale-up-v4-monthly"
    chargebee_subscription.save()

    OrganisationSubscriptionInformationCache.objects.create(
        organisation=organisation,
        allowed_seats=expected_seats,
        allowed_projects=expected_projects,
        allowed_30d_api_calls=expected_api_calls,
        chargebee_email=expected_chargebee_email,
        feature_history_visibility_days=expected_feature_history_visibility_days,
        audit_log_visibility_days=expected_audit_log_visibility_days,
    )

    url = reverse(
        "api-v1:organisations:organisation-get-subscription-metadata",
        args=[organisation.pk],
    )

    mocker.patch("organisations.models.is_saas", return_value=True)

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "max_seats": expected_seats,
        "max_projects": expected_projects,
        "max_api_calls": expected_api_calls,
        "payment_source": CHARGEBEE,
        "chargebee_email": expected_chargebee_email,
        "feature_history_visibility_days": expected_feature_history_visibility_days,
        "audit_log_visibility_days": expected_audit_log_visibility_days,
    }


def test_get_subscription_metadata__scale_up_v2_with_cache__preserves_old_plan_audit_log(
    organisation: Organisation,
    admin_client: APIClient,
    chargebee_subscription: Subscription,
    mocker: MagicMock,
) -> None:
    # Given
    expected_seats = 10
    expected_projects = 3
    expected_api_calls = 100
    expected_chargebee_email = "test@example.com"
    expected_feature_history_visibility_days = 14

    chargebee_subscription.plan = "scale-up-v2"
    chargebee_subscription.save()

    OrganisationSubscriptionInformationCache.objects.create(
        organisation=organisation,
        allowed_seats=expected_seats,
        allowed_projects=expected_projects,
        allowed_30d_api_calls=expected_api_calls,
        chargebee_email=expected_chargebee_email,
        feature_history_visibility_days=expected_feature_history_visibility_days,
        audit_log_visibility_days=30,
    )

    url = reverse(
        "api-v1:organisations:organisation-get-subscription-metadata",
        args=[organisation.pk],
    )

    mocker.patch("organisations.models.is_saas", return_value=True)

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "max_seats": expected_seats,
        "max_projects": expected_projects,
        "max_api_calls": expected_api_calls,
        "payment_source": CHARGEBEE,
        "chargebee_email": expected_chargebee_email,
        "feature_history_visibility_days": expected_feature_history_visibility_days,
        "audit_log_visibility_days": None,
    }


def test_get_subscription_metadata__no_cache__fetches_from_chargebee(
    mocker: MockerFixture,
    organisation: Organisation,
    admin_client: APIClient,
    chargebee_subscription: Subscription,
) -> None:
    # Given
    expected_seats = 10
    expected_projects = 5
    expected_api_calls = 100
    expected_chargebee_email = "test@example.com"

    expected_feature_history_visibility_days = DEFAULT_VERSION_LIMIT_DAYS
    expected_audit_log_visibility_days = 0

    chargebee_subscription.plan = "scale-up-v4-monthly"
    chargebee_subscription.save()

    mocker.patch("organisations.models.is_saas", return_value=True)
    get_subscription_metadata = mocker.patch(
        "organisations.models.get_subscription_metadata_from_id",
        return_value=ChargebeeObjMetadata(
            seats=expected_seats,
            projects=expected_projects,
            api_calls=expected_api_calls,
            chargebee_email=expected_chargebee_email,
        ),
    )

    url = reverse(
        "api-v1:organisations:organisation-get-subscription-metadata",
        args=[organisation.pk],
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "max_seats": expected_seats,
        "max_projects": expected_projects,
        "max_api_calls": expected_api_calls,
        "payment_source": CHARGEBEE,
        "chargebee_email": expected_chargebee_email,
        "feature_history_visibility_days": expected_feature_history_visibility_days,
        "audit_log_visibility_days": expected_audit_log_visibility_days,
    }
    get_subscription_metadata.assert_called_once_with(
        chargebee_subscription.subscription_id
    )


def test_get_subscription_metadata__no_paid_subscription__returns_free_plan_defaults(
    mocker: MockerFixture, organisation: Organisation, admin_client: APIClient
) -> None:
    # Given
    get_subscription_metadata = mocker.patch(
        "organisations.models.get_subscription_metadata_from_id"
    )
    assert organisation.subscription.subscription_id is None
    url = reverse(
        "api-v1:organisations:organisation-get-subscription-metadata",
        args=[organisation.pk],
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.data == {
        "chargebee_email": None,
        "max_api_calls": 50000,
        # MAX_PROJECTS_IN_FREE_PLAN is set to 10 in tests, as there are tests that needs to create more
        # than 1 project within a single organisation using the default subscription
        "max_projects": settings.MAX_PROJECTS_IN_FREE_PLAN,
        "max_seats": 1,
        "payment_source": None,
        "feature_history_visibility_days": DEFAULT_VERSION_LIMIT_DAYS,
        "audit_log_visibility_days": 0,
    }

    get_subscription_metadata.assert_not_called()


def test_get_subscription_metadata__chargebee_error__returns_defaults(  # type: ignore[no-untyped-def]
    organisation, admin_client, chargebee_subscription
) -> None:
    # Given
    url = reverse(
        "api-v1:organisations:organisation-get-subscription-metadata",
        args=[organisation.pk],
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    assert response.json() == {
        "max_seats": MAX_SEATS_IN_FREE_PLAN,
        "max_api_calls": MAX_API_CALLS_IN_FREE_PLAN,
        "max_projects": settings.MAX_PROJECTS_IN_FREE_PLAN,
        "payment_source": None,
        "chargebee_email": None,
        "feature_history_visibility_days": DEFAULT_VERSION_LIMIT_DAYS,
        "audit_log_visibility_days": 0,
    }


def test_invite_user__with_permission_groups__creates_invite_with_groups(  # type: ignore[no-untyped-def]
    settings, admin_client, organisation, user_permission_group
) -> None:
    # Given
    settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["invite"] = None

    url = reverse("api-v1:organisations:organisation-invite", args=[organisation.pk])
    invited_email = "test@example.com"

    data = {
        "invites": [
            {
                "email": invited_email,
                "role": OrganisationRole.ADMIN.name,
                "permission_groups": [user_permission_group.id],
            }
        ]
    }

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert response.json()[0]["permission_groups"] == [user_permission_group.id]

    # and
    invite = Invite.objects.get(email=invited_email)
    assert user_permission_group in invite.permission_groups.all()


@pytest.mark.parametrize(
    "query_string, expected_filter_args",
    (
        ("", {}),
        ("project_id=1", {"project_id": 1}),
        ("project_id=1&environment_id=1", {"project_id": 1, "environment_id": 1}),
        ("environment_id=1", {"environment_id": 1}),
    ),
)
def test_get_influx_data__with_filter_params__returns_filtered_events(  # type: ignore[no-untyped-def]
    mocker, admin_client, organisation, query_string, expected_filter_args
) -> None:
    # Given
    base_url = reverse(
        "api-v1:organisations:organisation-get-influx-data", args=[organisation.id]
    )
    url = f"{base_url}?{query_string}"
    mock_get_multiple_event_list_for_organisation = mocker.patch(
        "organisations.views.get_multiple_event_list_for_organisation"
    )
    mock_get_multiple_event_list_for_organisation.return_value = []

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    mock_get_multiple_event_list_for_organisation.assert_called_once_with(
        str(organisation.id), **expected_filter_args
    )
    assert response.json() == {"events_list": []}


@freeze_time("2023-07-31 12:00:00")
@pytest.mark.parametrize(
    "plan_id, max_seats, max_api_calls, max_projects, is_updated",
    [
        ("plan-id", 3, 100, 3, False),
        ("updated-plan-id", 5, 500, 10, True),
    ],
)
@mock.patch("organisations.models.get_plan_meta_data")
@mock.patch("organisations.chargebee.webhook_handlers.extract_subscription_metadata")
def test_chargebee_webhook__plan_changed__updates_seats_and_api_calls(  # type: ignore[no-untyped-def]
    mock_extract_subscription_metadata,
    mock_get_plan_meta_data,
    subscription,
    admin_client,
    admin_user,
    organisation,
    plan_id,
    max_seats,
    max_api_calls,
    max_projects,
    is_updated,
    log: StructuredLogCapture,
) -> None:
    # Given
    chargebee_email = "chargebee@test.com"
    url = reverse("api-v1:chargebee-webhook")
    updated_at = (
        datetime.now(tz=UTC) - timedelta(days=1)
    )  # The timestamp representing the last update time, one day ago from the current time.

    mock_get_plan_meta_data.return_value = {
        "seats": max_seats,
        "api_calls": max_api_calls,
    }
    mock_extract_subscription_metadata.return_value = ChargebeeObjMetadata(
        seats=max_seats,
        api_calls=max_api_calls,
        projects=max_projects,
        chargebee_email=chargebee_email,
    )
    subscription.subscription_id = "sub-id"
    subscription.save()
    previous_plan = subscription.plan

    data = {
        "event_type": "subscription_changed",
        "content": {
            "subscription": {
                "status": "active",
                "id": subscription.subscription_id,
                "plan_id": plan_id,
            },
            "customer": {"email": chargebee_email},
        },
    }

    if is_updated:
        subscription_information_cache = (
            OrganisationSubscriptionInformationCache.objects.create(
                organisation=organisation,
                allowed_seats=1,
                allowed_30d_api_calls=10,
                allowed_projects=1,
                chargebee_email=chargebee_email,
                chargebee_updated_at=updated_at,
                influx_updated_at=None,
            )
        )

    # When
    res = admin_client.post(url, data=json.dumps(data), content_type="application/json")

    subscription_information_cache = (
        OrganisationSubscriptionInformationCache.objects.get(organisation=organisation)
    )

    subscription.refresh_from_db()
    # Then
    assert res.status_code == status.HTTP_200_OK
    assert subscription.plan == plan_id
    assert subscription.max_seats == max_seats
    assert subscription.max_api_calls == max_api_calls

    assert subscription_information_cache.allowed_seats == max_seats
    assert subscription_information_cache.allowed_30d_api_calls == max_api_calls
    assert subscription_information_cache.allowed_projects == max_projects
    assert subscription_information_cache.chargebee_email == chargebee_email
    assert subscription_information_cache.chargebee_updated_at
    assert subscription_information_cache.influx_updated_at is None
    if is_updated:
        assert subscription_information_cache.chargebee_updated_at > updated_at
    assert log.events == [
        {
            "level": "info",
            "event": "subscription.updated",
            "organisation__id": organisation.id,
            "chargebee__event_type": "subscription_changed",
            "subscription__status": "active",
            "subscription__plan": plan_id,
            "subscription__previous_plan": previous_plan,
            "subscription__cancel_reason": None,
            "subscription__cancel_reason_code": None,
            "amplitude__group_properties__plan": plan_id,
            "amplitude__group_properties__subscription_status": "active",
            "http__request__method": "POST",
            "http__route": "/api/v1/cb-webhook/",
            "user__id": str(admin_user.uuid),
        }
    ]


def test_delete_organisation__other_org_exists__preserves_other_subscriptions(  # type: ignore[no-untyped-def]
    admin_client, admin_user, organisation, subscription
) -> None:
    """
    Test to verify workaround for bug in django-softdelete as per issue here:
    https://github.com/scoursen/django-softdelete/issues/99
    """

    # Given
    # another organisation
    another_organisation = Organisation.objects.create(name="another org")
    admin_user.add_organisation(another_organisation)

    url = reverse("api-v1:organisations:organisation-detail", args=[organisation.id])

    # When
    response = admin_client.delete(url)

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT

    assert Subscription.objects.filter(organisation=another_organisation).exists()


def test_make_group_admin__user_not_in_group__returns_404(  # type: ignore[no-untyped-def]
    admin_client, admin_user, organisation, user_permission_group
) -> None:
    # Given
    another_user = FFAdminUser.objects.create(email="another_user@example.com")
    another_user.add_organisation(organisation)
    url = reverse(
        "api-v1:organisations:make-user-group-admin",
        args=[organisation.id, user_permission_group.id, another_user.id],
    )

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_make_group_admin__user_in_group__sets_group_admin(  # type: ignore[no-untyped-def]
    admin_client, admin_user, organisation, user_permission_group
) -> None:
    # Given
    another_user = FFAdminUser.objects.create(email="another_user@example.com")
    another_user.add_organisation(organisation)
    another_user.permission_groups.add(user_permission_group)
    url = reverse(
        "api-v1:organisations:make-user-group-admin",
        args=[organisation.id, user_permission_group.id, another_user.id],
    )

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert (
        UserPermissionGroupMembership.objects.get(
            ffadminuser=another_user,
            userpermissiongroup=user_permission_group,
        ).group_admin
        is True
    )


def test_make_group_admin__non_admin_user__returns_403(
    staff_client: APIClient,
    organisation: Organisation,
    user_permission_group: UserPermissionGroup,
) -> None:
    # Given
    another_user = FFAdminUser.objects.create(email="another_user@example.com")
    another_user.add_organisation(organisation)
    another_user.permission_groups.add(user_permission_group)
    url = reverse(
        "api-v1:organisations:make-user-group-admin",
        args=[organisation.id, user_permission_group.id, another_user.id],
    )

    # When
    response = staff_client.post(url)

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_remove_group_admin__user_not_in_group__returns_404(  # type: ignore[no-untyped-def]
    admin_client, admin_user, organisation, user_permission_group
) -> None:
    # Given
    another_user = FFAdminUser.objects.create(email="another_user@example.com")
    another_user.add_organisation(organisation)
    url = reverse(
        "api-v1:organisations:remove-user-group-admin",
        args=[organisation.id, user_permission_group.id, another_user.id],
    )

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND


def test_remove_group_admin__user_is_group_admin__removes_group_admin(  # type: ignore[no-untyped-def]
    admin_client, admin_user, organisation, user_permission_group
) -> None:
    # Given
    another_user = FFAdminUser.objects.create(email="another_user@example.com")
    another_user.add_organisation(organisation)
    another_user.permission_groups.add(user_permission_group)
    another_user.make_group_admin(user_permission_group.id)
    url = reverse(
        "api-v1:organisations:remove-user-group-admin",
        args=[organisation.id, user_permission_group.id, another_user.id],
    )

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert (
        UserPermissionGroupMembership.objects.get(
            ffadminuser=another_user,
            userpermissiongroup=user_permission_group,
        ).group_admin
        is False
    )


def test_remove_group_admin__non_admin_user__returns_403(
    staff_client: APIClient,
    organisation: Organisation,
    user_permission_group: UserPermissionGroup,
) -> None:
    # Given
    another_user = FFAdminUser.objects.create(email="another_user@example.com")
    another_user.add_organisation(organisation)
    another_user.permission_groups.add(user_permission_group)
    another_user.make_group_admin(user_permission_group.id)
    url = reverse(
        "api-v1:organisations:remove-user-group-admin",
        args=[organisation.id, user_permission_group.id, another_user.id],
    )

    # When
    response = staff_client.post(url)
    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_list_user_groups__group_admin__returns_only_admin_groups(  # type: ignore[no-untyped-def]
    organisation, api_client
) -> None:
    # Given
    user1 = FFAdminUser.objects.create(email="user1@example.com")
    user2 = FFAdminUser.objects.create(email="user2@example.com")

    user1.add_organisation(organisation)
    user2.add_organisation(organisation)

    user_permission_group_1 = UserPermissionGroup.objects.create(
        organisation=organisation, name="group1"
    )
    user_permission_group_2 = UserPermissionGroup.objects.create(
        organisation=organisation, name="group2"
    )

    UserPermissionGroupMembership.objects.create(
        ffadminuser=user1, userpermissiongroup=user_permission_group_1, group_admin=True
    )
    UserPermissionGroupMembership.objects.create(
        ffadminuser=user2, userpermissiongroup=user_permission_group_2, group_admin=True
    )
    UserPermissionGroupMembership.objects.create(
        ffadminuser=user1, userpermissiongroup=user_permission_group_2
    )

    api_client.force_authenticate(user1)
    url = reverse(
        "api-v1:organisations:organisation-groups-list", args=[organisation.id]
    )

    # When
    response = api_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    response_json = response.json()
    assert response_json["count"] == 1
    assert response_json["results"][0]["id"] == user_permission_group_1.id


def test_list_my_groups__user_in_one_group__returns_only_own_groups(  # type: ignore[no-untyped-def]
    organisation, api_client
) -> None:
    # Given
    user1 = FFAdminUser.objects.create(email="user1@example.com")
    user2 = FFAdminUser.objects.create(email="user2@example.com")

    user1.add_organisation(organisation)
    user2.add_organisation(organisation)

    # Group 1 with user 1 in it only
    user_permission_group_1 = UserPermissionGroup.objects.create(
        organisation=organisation, name="group1"
    )
    UserPermissionGroupMembership.objects.create(
        ffadminuser=user1, userpermissiongroup=user_permission_group_1
    )

    # Group 2 with user 2 in it only
    user_permission_group_2 = UserPermissionGroup.objects.create(
        organisation=organisation, name="group2"
    )
    UserPermissionGroupMembership.objects.create(
        ffadminuser=user2, userpermissiongroup=user_permission_group_2
    )

    api_client.force_authenticate(user1)
    url = reverse(
        "api-v1:organisations:organisation-groups-my-groups", args=[organisation.id]
    )

    # When
    response = api_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    response_json = response.json()
    assert response_json["count"] == 1
    assert response_json["results"][0] == {
        "id": user_permission_group_1.id,
        "name": user_permission_group_1.name,
    }


def test_chargebee_webhook__payment_failed_dunning__sets_dunning_status(
    staff_client: FFAdminUser, subscription: Subscription
) -> None:
    # Given
    subscription.billing_status = SUBSCRIPTION_BILLING_STATUS_ACTIVE
    subscription.subscription_id = "best_id"
    subscription.save()

    data = {
        "id": "someId",
        "occurred_at": 1699630568,
        "object": "event",
        "api_version": "v2",
        "content": {
            "invoice": {
                "subscription_id": subscription.subscription_id,
                "dunning_status": "in_progress",
            },
        },
        "event_type": "payment_failed",
    }

    url = reverse("api-v1:chargebee-webhook")

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == 200
    subscription.refresh_from_db()
    assert subscription.billing_status == SUBSCRIPTION_BILLING_STATUS_DUNNING


def test_chargebee_webhook__payment_failed_not_dunning__keeps_active_status(
    staff_client: FFAdminUser, subscription: Subscription
) -> None:
    # Given
    subscription.billing_status = SUBSCRIPTION_BILLING_STATUS_ACTIVE
    subscription.subscription_id = "best_id"
    subscription.save()

    data = {
        "id": "someId",
        "occurred_at": 1699630568,
        "object": "event",
        "api_version": "v2",
        "content": {
            "invoice": {
                "subscription_id": subscription.subscription_id,
                "dunning_status": "inactive",  # Key field
            },
        },
        "event_type": "payment_failed",
    }

    url = reverse("api-v1:chargebee-webhook")

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == 200
    subscription.refresh_from_db()

    # Since the dunning inactive keep subscription active
    assert subscription.billing_status == SUBSCRIPTION_BILLING_STATUS_ACTIVE


def test_chargebee_webhook__cancelled_subscription__removes_extra_users(
    staff_client: APIClient,
    subscription: Subscription,
    organisation: Organisation,
) -> None:
    # Given
    cancellation_date = datetime.now(tz=UTC)
    current_term_end = int(datetime.timestamp(cancellation_date))
    subscription.subscription_id = "subscription_id23"
    subscription.save()

    data = {
        "content": {
            "subscription": {
                "status": "cancelled",
                "id": subscription.subscription_id,
                "current_term_end": current_term_end,
            },
            "customer": {
                "email": "chargebee@bullet-train.io",
            },
        }
    }

    url = reverse("api-v1:chargebee-webhook")
    assert organisation.num_seats == 2

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == 200

    subscription.refresh_from_db()

    # Subscription is now a free plan.
    assert subscription.cancellation_date is None
    organisation.refresh_from_db()
    assert organisation.num_seats == 1


def test_chargebee_webhook__payment_failed_no_subscription_id__keeps_active_status(
    staff_client: FFAdminUser, subscription: Subscription
) -> None:
    # Given
    subscription.billing_status = SUBSCRIPTION_BILLING_STATUS_ACTIVE
    subscription.subscription_id = "best_id"
    subscription.save()

    data = {
        "id": "someId",
        "occurred_at": 1699630568,
        "object": "event",
        "api_version": "v2",
        "content": {
            "invoice": {  # Missing subscription id
                "dunning_status": "in_progress",
            },
        },
        "event_type": "payment_failed",
    }

    url = reverse("api-v1:chargebee-webhook")

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == 200
    subscription.refresh_from_db()
    assert subscription.billing_status == SUBSCRIPTION_BILLING_STATUS_ACTIVE


def test_chargebee_webhook__addon_deleted_event__triggers_cache_rebuild(
    staff_client: FFAdminUser,
    mocker: MockerFixture,
) -> None:
    # Given
    data = {
        "id": "ev_XpbG6hnQqGFm2n3O",
        "occurred_at": 1341085213,
        "source": "api",
        "user": "full_access_key_v1",
        "object": "event",
        "api_version": "v2",
        "content": {
            "addon": {
                "id": "support",
                "name": "Support",
                "description": "This is addon added when support is needed",
                "type": "quantity",
                "charge_type": "recurring",
                "price": 1000,
                "period": 1,
                "period_unit": "month",
                "status": "deleted",
            }
        },
        "event_type": "addon_deleted",
    }

    url = reverse("api-v1:chargebee-webhook")
    task = mocker.patch(
        "organisations.chargebee.webhook_handlers.update_chargebee_cache"
    )
    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )
    # Then
    assert response.status_code == 200
    task.delay.assert_called_once_with()


def test_chargebee_webhook__payment_succeeded__sets_active_status(
    staff_client: FFAdminUser, subscription: Subscription
) -> None:
    # Given
    subscription.billing_status = SUBSCRIPTION_BILLING_STATUS_DUNNING
    subscription.subscription_id = "best_id"
    subscription.save()

    data = {
        "id": "someId",
        "occurred_at": 1699630568,
        "object": "event",
        "api_version": "v2",
        "content": {
            "invoice": {
                "subscription_id": subscription.subscription_id,
            },
        },
        "event_type": "payment_succeeded",
    }

    url = reverse("api-v1:chargebee-webhook")

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == 200
    subscription.refresh_from_db()
    assert subscription.billing_status == SUBSCRIPTION_BILLING_STATUS_ACTIVE


def test_chargebee_webhook__payment_succeeded_no_subscription_id__keeps_dunning_status(
    staff_client: FFAdminUser, subscription: Subscription
) -> None:
    # Given
    subscription.billing_status = SUBSCRIPTION_BILLING_STATUS_DUNNING
    subscription.subscription_id = "best_id"
    subscription.save()

    data = {
        "id": "someId",
        "occurred_at": 1699630568,
        "object": "event",
        "api_version": "v2",
        "content": {
            "invoice": {"not_subscription_id": "irrelevant data"},
        },
        "event_type": "payment_succeeded",
    }

    url = reverse("api-v1:chargebee-webhook")

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == 200
    subscription.refresh_from_db()
    assert subscription.billing_status == SUBSCRIPTION_BILLING_STATUS_DUNNING


def test_list_organisations__dunning_subscription__shows_dunning_status(
    staff_client: FFAdminUser, subscription: Subscription
) -> None:
    # Given
    subscription.billing_status = SUBSCRIPTION_BILLING_STATUS_DUNNING
    subscription.save()
    url = reverse("api-v1:organisations:organisation-list")

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == 200
    assert len(response.data["results"]) == 1
    _subscription = response.data["results"][0]["subscription"]
    assert _subscription["id"] == subscription.id
    assert _subscription["billing_status"] == SUBSCRIPTION_BILLING_STATUS_DUNNING


def test_list_group_summaries__groups_exist__returns_summaries(
    organisation: Organisation, staff_client: APIClient
) -> None:
    # Given
    user_permission_group_1 = UserPermissionGroup.objects.create(
        organisation=organisation, name="group1"
    )
    user_permission_group_2 = UserPermissionGroup.objects.create(
        organisation=organisation, name="group2"
    )

    url = reverse(
        "api-v1:organisations:organisation-groups-summaries", args=[organisation.id]
    )

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    response_json = response.json()
    assert len(response_json) == 2
    assert response_json[0] == {
        "id": user_permission_group_1.id,
        "name": user_permission_group_1.name,
    }
    assert response_json[1] == {
        "id": user_permission_group_2.id,
        "name": user_permission_group_2.name,
    }


def test_list_group_summaries__user_from_other_org__returns_403(
    organisation: Organisation, api_client: APIClient
) -> None:
    # Given
    UserPermissionGroup.objects.create(organisation=organisation, name="group1")

    organisation_2 = Organisation.objects.create(name="org2")
    org2_user = FFAdminUser.objects.create(email="org2user@example.com")
    org2_user.add_organisation(organisation_2)
    api_client.force_authenticate(org2_user)

    url = reverse(
        "api-v1:organisations:organisation-groups-summaries", args=[organisation.id]
    )

    # When
    response = api_client.get(url)

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_list_group_summaries__non_admin_master_api_key__returns_all_groups(
    organisation: Organisation,
    master_api_key: tuple[MasterAPIKey, str],
    api_client: APIClient,
) -> None:
    # Given
    group = UserPermissionGroup.objects.create(organisation=organisation, name="group")
    api_client.credentials(HTTP_AUTHORIZATION=f"Api-Key {master_api_key[1]}")

    url = reverse(
        "api-v1:organisations:organisation-groups-summaries", args=[organisation.id]
    )

    # When
    response = api_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == [{"id": group.id, "name": group.name}]


def test_list_organisation_users__non_admin_master_api_key__returns_users(
    organisation: Organisation,
    staff_user: FFAdminUser,
    master_api_key: tuple[MasterAPIKey, str],
    api_client: APIClient,
) -> None:
    # Given
    api_client.credentials(HTTP_AUTHORIZATION=f"Api-Key {master_api_key[1]}")

    url = reverse(
        "api-v1:organisations:organisation-users-list", args=[organisation.id]
    )

    # When
    response = api_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert staff_user.id in {user["id"] for user in response.json()}


def test_get_api_usage_notifications__no_subscription_cache__returns_empty(
    staff_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    url = reverse(
        "api-v1:organisations:organisation-api-usage-notification",
        args=[organisation.id],
    )

    now = timezone.now()
    OrganisationAPIUsageNotification.objects.create(
        organisation=organisation,
        percent_usage=90,
        notified_at=now,
    )

    assert hasattr(organisation, "subscription_information_cache") is False

    # When
    response = staff_client.get(url)

    # Then
    # There are no results even if there is a notification because
    # the information cache can't provide an estimate as to API usage.
    assert response.status_code == status.HTTP_200_OK
    assert response.data["results"] == []


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_api_usage_notifications__with_cache__returns_highest_notification(
    staff_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    url = reverse(
        "api-v1:organisations:organisation-api-usage-notification",
        args=[organisation.id],
    )

    now = timezone.now()
    OrganisationSubscriptionInformationCache.objects.create(
        organisation=organisation,
        allowed_seats=10,
        allowed_projects=3,
        allowed_30d_api_calls=100,
        chargebee_email="test@example.com",
        current_billing_term_starts_at=now - timedelta(days=45),
        current_billing_term_ends_at=now + timedelta(days=320),
    )

    # Add three notifications, but we only get the 100% one.
    OrganisationAPIUsageNotification.objects.create(
        organisation=organisation,
        percent_usage=90,
        notified_at=now,
    )
    OrganisationAPIUsageNotification.objects.create(
        organisation=organisation,
        percent_usage=75,
        notified_at=now,
    )
    OrganisationAPIUsageNotification.objects.create(
        organisation=organisation,
        percent_usage=100,
        notified_at=now,
    )

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    assert len(response.data["results"]) == 1
    assert response.data["results"][0]["notified_at"] == "2023-01-19T09:09:47.325132Z"
    assert response.data["results"][0]["organisation_id"] == organisation.id
    assert response.data["results"][0]["percent_usage"] == 100


@pytest.mark.freeze_time("2023-01-19T09:09:47.325132+00:00")
def test_get_api_usage_notifications__stale_notification__returns_empty(
    staff_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    url = reverse(
        "api-v1:organisations:organisation-api-usage-notification",
        args=[organisation.id],
    )

    now = timezone.now()
    OrganisationSubscriptionInformationCache.objects.create(
        organisation=organisation,
        allowed_seats=10,
        allowed_projects=3,
        allowed_30d_api_calls=100,
        chargebee_email="test@example.com",
        current_billing_term_starts_at=now - timedelta(days=45),
        current_billing_term_ends_at=now + timedelta(days=320),
    )

    # Create a notification in the past which should not be shown.
    OrganisationAPIUsageNotification.objects.create(
        organisation=organisation,
        percent_usage=90,
        notified_at=now - timedelta(20),
    )

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.data["results"]) == 0


def test_remove_user__non_organisation_member__returns_403(
    staff_user: FFAdminUser, organisation: Organisation, api_client: APIClient
) -> None:
    # Given
    another_organisation = Organisation.objects.create(name="another organisation")
    another_user = FFAdminUser.objects.create(email="another_user@example.com")
    another_user.add_organisation(another_organisation)
    api_client.force_authenticate(another_user)

    url = reverse(
        "api-v1:organisations:organisation-remove-users", args=[organisation.id]
    )

    data = [{"id": staff_user.id}]

    # When
    response = api_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_remove_user__non_admin_user__returns_403(
    staff_user: FFAdminUser,
    organisation: Organisation,
    staff_client: APIClient,
    admin_user: FFAdminUser,
) -> None:
    # Given
    url = reverse(
        "api-v1:organisations:organisation-remove-users", args=[organisation.id]
    )

    data = [{"id": admin_user.id}]

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_remove_user__non_numeric_organisation_id__returns_400(
    staff_client: APIClient,
) -> None:
    # Given
    url = reverse("api-v1:organisations:organisation-remove-users", args=["foo"])

    data = []  # type: ignore[var-annotated]

    # When
    response = staff_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


def test_get_detailed_permissions__own_user__returns_permissions(
    staff_client: APIClient,
    with_organisation_permissions: WithOrganisationPermissionsCallable,
    organisation: Organisation,
    staff_user: FFAdminUser,
) -> None:
    # Given
    with_organisation_permissions([CREATE_PROJECT])  # type: ignore[call-arg]
    url = reverse(
        "api-v1:organisations:organisation-user-detailed-permissions",
        args=[organisation.id, staff_user.id],
    )

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["admin"] is False
    assert response.json()["is_directly_granted"] is False
    assert response.json()["derived_from"] == {"groups": [], "roles": []}
    assert response.json()["permissions"] == [
        {
            "permission_key": "CREATE_PROJECT",
            "is_directly_granted": True,
            "derived_from": {"groups": [], "roles": []},
        }
    ]


def test_get_detailed_permissions__other_user_non_admin__returns_403(
    staff_client: APIClient,
    with_organisation_permissions: WithOrganisationPermissionsCallable,
    organisation: Organisation,
    admin_user: FFAdminUser,
) -> None:
    # Given
    with_organisation_permissions([CREATE_PROJECT])  # type: ignore[call-arg]
    url = reverse(
        "api-v1:organisations:organisation-user-detailed-permissions",
        args=[organisation.id, admin_user.id],
    )

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_detailed_permissions__other_user_as_admin__returns_permissions(
    admin_client: APIClient,
    with_organisation_permissions: WithOrganisationPermissionsCallable,
    organisation: Organisation,
    admin_user: FFAdminUser,
    staff_user: FFAdminUser,
) -> None:
    # Given
    with_organisation_permissions([CREATE_PROJECT])  # type: ignore[call-arg]
    url = reverse(
        "api-v1:organisations:organisation-user-detailed-permissions",
        args=[organisation.id, staff_user.id],
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["admin"] is False
    assert response.json()["is_directly_granted"] is False
    assert response.json()["derived_from"] == {"groups": [], "roles": []}
    assert response.json()["permissions"] == [
        {
            "permission_key": "CREATE_PROJECT",
            "is_directly_granted": True,
            "derived_from": {"groups": [], "roles": []},
        }
    ]
