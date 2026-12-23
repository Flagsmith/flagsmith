from datetime import timedelta
from typing import Any

import pytest
from django.urls import reverse
from django.utils import timezone
from pytest_lazy_fixtures import lf, lfc
from pytest_mock import MockerFixture
from rest_framework import status
from rest_framework.test import APIClient

from organisations.models import (
    Organisation,
    OrganisationRole,
    UserOrganisation,
)
from projects.models import Project, UserPermissionGroupProjectPermission
from tests.types import WithOrganisationPermissionsCallable
from users.models import FFAdminUser, UserPermissionGroup


@pytest.fixture()
def deactivated_staff_user(
    organisation: Organisation, staff_user: FFAdminUser
) -> FFAdminUser:
    staff_user.set_organisation_membership_active(organisation, is_active=False)
    return staff_user


@pytest.fixture()
def deactivated_group_admin_group(
    organisation: Organisation,
    project: Project,
    deactivated_staff_user: FFAdminUser,
) -> UserPermissionGroup:
    group: UserPermissionGroup = UserPermissionGroup.objects.create(
        organisation=organisation, name="Project admins"
    )
    group.users.add(deactivated_staff_user)
    deactivated_staff_user.make_group_admin(group.id)
    UserPermissionGroupProjectPermission.objects.create(
        group=group, project=project, admin=True
    )
    return group


@pytest.fixture()
def deactivated_group_admin_group_path(
    organisation: Organisation,
    deactivated_group_admin_group: UserPermissionGroup,
) -> str:
    return f"/api/v1/organisations/{organisation.id}/groups/{deactivated_group_admin_group.id}/"


def test_user_organisation__default__is_active(
    organisation: Organisation, staff_user: FFAdminUser
) -> None:
    # Given
    # An organisation with a freshly added member.

    # When
    user_organisation = UserOrganisation.objects.get(
        user=staff_user, organisation=organisation
    )

    # Then
    assert user_organisation.is_active is True


def test_num_seats__deactivated_membership__is_not_counted(
    organisation: Organisation,
    admin_user: FFAdminUser,
    deactivated_staff_user: FFAdminUser,
) -> None:
    # Given
    # The organisation fixture has two members, one of which is now deactivated.

    # When
    num_seats = organisation.num_seats

    # Then
    assert num_seats == 1


def test_over_plan_seats_limit__deactivated_membership__is_not_counted(
    organisation: Organisation, deactivated_staff_user: FFAdminUser
) -> None:
    # Given
    organisation.subscription.max_seats = 1
    organisation.subscription.save()

    # When
    over_plan_seats_limit = organisation.over_plan_seats_limit()

    # Then
    assert over_plan_seats_limit is False


@pytest.mark.saas_mode
def test_set_organisation_membership_active__reactivate_over_seat_limit__is_allowed(
    organisation: Organisation,
    deactivated_staff_user: FFAdminUser,
) -> None:
    # Given
    # Reactivation is driven by an external identity provider over SCIM, so it
    # deliberately goes over the seat limit rather than failing the call.
    organisation.subscription.max_seats = 1
    organisation.subscription.save()

    # When
    deactivated_staff_user.set_organisation_membership_active(
        organisation, is_active=True
    )

    # Then
    assert deactivated_staff_user.belongs_to(organisation.id) is True
    assert organisation.num_seats == 2
    assert organisation.over_plan_seats_limit() is True


def test_set_organisation_membership_active__reactivate__restores_access(
    organisation: Organisation, deactivated_staff_user: FFAdminUser
) -> None:
    # Given
    assert deactivated_staff_user.belongs_to(organisation.id) is False

    # When
    deactivated_staff_user.set_organisation_membership_active(
        organisation, is_active=True
    )

    # Then
    assert deactivated_staff_user.belongs_to(organisation.id) is True
    assert organisation.num_seats == 2


@pytest.mark.parametrize("is_active", [True, False])
def test_set_organisation_membership_active__no_change__does_not_write(
    organisation: Organisation,
    staff_user: FFAdminUser,
    mocker: MockerFixture,
    is_active: bool,
) -> None:
    # Given
    staff_user.set_organisation_membership_active(organisation, is_active=is_active)
    mocked_save = mocker.patch.object(UserOrganisation, "save")

    # When
    # The membership is already in the requested state.
    staff_user.set_organisation_membership_active(organisation, is_active=is_active)

    # Then
    mocked_save.assert_not_called()
    assert staff_user.belongs_to(organisation.id) is is_active


def test_belongs_to__deactivated_membership__returns_false(
    organisation: Organisation, deactivated_staff_user: FFAdminUser
) -> None:
    # Given
    # A user whose membership of the organisation has been deactivated.

    # When
    belongs_to = deactivated_staff_user.belongs_to(organisation.id)

    # Then
    assert belongs_to is False


def test_is_organisation_admin__deactivated_membership__returns_false(
    organisation: Organisation, admin_user: FFAdminUser
) -> None:
    # Given
    assert admin_user.is_organisation_admin(organisation) is True

    # When
    admin_user.set_organisation_membership_active(organisation, is_active=False)

    # Then
    assert admin_user.is_organisation_admin(organisation) is False
    assert list(admin_user.get_admin_organisations()) == []


def test_get_active_organisations__deactivated_membership__is_excluded(
    organisation: Organisation, deactivated_staff_user: FFAdminUser
) -> None:
    # Given
    # A user whose membership of the organisation has been deactivated.

    # When
    active_organisations = deactivated_staff_user.get_active_organisations()

    # Then
    assert list(active_organisations) == []
    # The membership itself is retained.
    assert list(deactivated_staff_user.organisations.all()) == [organisation]


def test_list_organisations__deactivated_membership__is_excluded(
    staff_client: APIClient,
    organisation: Organisation,
    deactivated_staff_user: FFAdminUser,
) -> None:
    # Given
    # A user whose membership of their only organisation has been deactivated.

    # When
    response = staff_client.get(reverse("api-v1:organisations:organisation-list"))

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["results"] == []


def test_retrieve_organisation__deactivated_membership__returns_403(
    staff_client: APIClient,
    organisation: Organisation,
    deactivated_staff_user: FFAdminUser,
) -> None:
    # Given
    # A user whose membership of the organisation has been deactivated.

    # When
    response = staff_client.get(
        reverse("api-v1:organisations:organisation-detail", args=[organisation.id])
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_permitted_projects__deactivated_membership__returns_nothing(
    organisation: Organisation,
    project: Project,
    admin_user: FFAdminUser,
) -> None:
    # Given
    assert list(admin_user.get_permitted_projects("VIEW_PROJECT")) == [project]

    # When
    admin_user.set_organisation_membership_active(organisation, is_active=False)

    # Then
    assert list(admin_user.get_permitted_projects("VIEW_PROJECT")) == []


def test_has_organisation_permission__deactivated_membership__returns_false(
    organisation: Organisation,
    staff_user: FFAdminUser,
    with_organisation_permissions: WithOrganisationPermissionsCallable,
) -> None:
    # Given
    with_organisation_permissions(["CREATE_PROJECT"], None)
    assert staff_user.has_organisation_permission(organisation, "CREATE_PROJECT")

    # When
    staff_user.set_organisation_membership_active(organisation, is_active=False)

    # Then
    assert (
        staff_user.has_organisation_permission(organisation, "CREATE_PROJECT") is False
    )


def test_login__deactivated_membership__succeeds(
    api_client: APIClient,
    organisation: Organisation,
    deactivated_staff_user: FFAdminUser,
) -> None:
    # Given
    password = FFAdminUser.objects.make_random_password()
    deactivated_staff_user.set_password(password)  # type: ignore[no-untyped-call]
    deactivated_staff_user.save()

    # When
    response = api_client.post(
        reverse("api-v1:custom_auth:custom-mfa-authtoken-login"),
        data={"email": deactivated_staff_user.email, "password": password},
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["key"]


def test_add_organisation__new_membership__is_active(
    organisation: Organisation,
) -> None:
    # Given
    user = FFAdminUser.objects.create(email="new@example.com")

    # When
    user.add_organisation(organisation, role=OrganisationRole.USER)

    # Then
    assert user.belongs_to(organisation.id) is True


def test_cancel_users__deactivated_earliest_admin__retains_an_active_admin(
    organisation: Organisation,
    admin_user: FFAdminUser,
    staff_user: FFAdminUser,
) -> None:
    # Given
    # The earliest-joined admin has left and been deactivated, so retaining
    # them would leave nobody able to access the organisation.
    founding_admin = FFAdminUser.objects.create(email="founder@example.com")
    founding_admin.add_organisation(organisation, role=OrganisationRole.ADMIN)
    UserOrganisation.objects.filter(
        user=founding_admin, organisation=organisation
    ).update(date_joined=timezone.now() - timedelta(days=365))
    founding_admin.set_organisation_membership_active(organisation, is_active=False)

    # When
    organisation.cancel_users()

    # Then
    assert admin_user.belongs_to(organisation.id) is True
    assert organisation.num_seats == 1
    assert not UserOrganisation.objects.filter(
        user=founding_admin, organisation=organisation
    ).exists()


def test_cancel_users__no_active_admin__retains_earliest_active_member(
    organisation: Organisation,
    admin_user: FFAdminUser,
    staff_user: FFAdminUser,
) -> None:
    # Given
    # Every admin is deactivated, leaving only a regular member holding a seat.
    admin_user.set_organisation_membership_active(organisation, is_active=False)

    # When
    organisation.cancel_users()

    # Then
    assert staff_user.belongs_to(organisation.id) is True
    assert organisation.num_seats == 1


def test_cancel_users__no_active_memberships__is_a_noop(
    organisation: Organisation,
    admin_user: FFAdminUser,
    staff_user: FFAdminUser,
) -> None:
    # Given
    # Nothing is holding a seat, so there is nothing to cancel down to.
    admin_user.set_organisation_membership_active(organisation, is_active=False)
    staff_user.set_organisation_membership_active(organisation, is_active=False)

    # When
    organisation.cancel_users()

    # Then
    assert organisation.num_seats == 0
    assert UserOrganisation.objects.filter(organisation=organisation).count() == 2


@pytest.mark.parametrize("is_active, expected", [(True, True), (False, False)])
def test_is_group_admin__membership_active_state__returns_expected(
    organisation: Organisation,
    deactivated_staff_user: FFAdminUser,
    deactivated_group_admin_group: UserPermissionGroup,
    is_active: bool,
    expected: bool,
) -> None:
    # Given
    deactivated_staff_user.set_organisation_membership_active(
        organisation, is_active=is_active
    )

    # When
    result = deactivated_staff_user.is_group_admin(deactivated_group_admin_group.id)

    # Then
    assert result is expected


def test_add_users_to_group__deactivated_group_admin__returns_403(
    staff_client: APIClient,
    organisation: Organisation,
    project: Project,
    deactivated_group_admin_group: UserPermissionGroup,
) -> None:
    # Given
    beneficiary = FFAdminUser.objects.create(email="beneficiary@example.com")
    beneficiary.add_organisation(organisation)

    # When
    response = staff_client.post(
        f"/api/v1/organisations/{organisation.id}/groups/{deactivated_group_admin_group.id}/add-users/",
        data={"user_ids": [beneficiary.id]},
        format="json",
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert not deactivated_group_admin_group.users.filter(id=beneficiary.id).exists()
    assert list(beneficiary.get_permitted_projects("VIEW_PROJECT")) == []


@pytest.mark.parametrize(
    "method, path, data",
    [
        ("get", lf("deactivated_group_admin_group_path"), None),
        ("put", lf("deactivated_group_admin_group_path"), {"name": "Renamed"}),
        ("patch", lf("deactivated_group_admin_group_path"), {"name": "Renamed"}),
        ("delete", lf("deactivated_group_admin_group_path"), None),
        (
            "post",
            lfc("{}remove-users/".format, lf("deactivated_group_admin_group_path")),
            {"user_ids": [lf("admin_user.id")]},
        ),
    ],
)
def test_group_detail_action__deactivated_group_admin__returns_403(
    staff_client: APIClient,
    admin_user: FFAdminUser,
    deactivated_group_admin_group: UserPermissionGroup,
    method: str,
    path: str,
    data: dict[str, Any] | None,
) -> None:
    # Given
    deactivated_group_admin_group.users.add(admin_user)

    # When
    response = getattr(staff_client, method)(path, data=data, format="json")

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    deactivated_group_admin_group.refresh_from_db()
    assert deactivated_group_admin_group.name == "Project admins"
    assert deactivated_group_admin_group.users.filter(id=admin_user.id).exists()
