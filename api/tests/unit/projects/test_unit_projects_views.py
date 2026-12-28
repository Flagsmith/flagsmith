import json
from datetime import timedelta

import pytest
from common.projects.permissions import (
    CREATE_ENVIRONMENT,
    CREATE_FEATURE,
    TAG_SUPPORTED_PERMISSIONS,
    VIEW_PROJECT,
)
from django.urls import reverse
from django.utils import timezone
from pytest_django.fixtures import SettingsWrapper
from pytest_lazy_fixtures import lf as lazy_fixture
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from rest_framework import status
from rest_framework.test import APIClient
from task_processor.task_run_method import TaskRunMethod

from environments.dynamodb.types import ProjectIdentityMigrationStatus
from environments.identities.models import Identity
from features.models import Feature, FeatureSegment
from organisations.models import Organisation, OrganisationRole, Subscription
from organisations.permissions.models import (
    OrganisationPermissionModel,
    UserOrganisationPermission,
)
from organisations.permissions.permissions import CREATE_PROJECT
from projects.models import (
    Project,
    ProjectPermissionModel,
    UserPermissionGroupProjectPermission,
    UserProjectPermission,
)
from segments.models import Segment
from tests.types import WithProjectPermissionsCallable
from users.models import FFAdminUser, UserPermissionGroup

now = timezone.now()
yesterday = now - timedelta(days=1)


def test_create_project__valid_data__returns_201_and_creates_project(
    settings: SettingsWrapper,
    admin_user: FFAdminUser,
    admin_client: APIClient,
    organisation: Organisation,
    enterprise_subscription: Subscription,
    log: StructuredLogCapture,
) -> None:
    # Given
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = None

    project_name = "project1"
    stale_flags_limit_days = 15

    data = {
        "name": project_name,
        "organisation": organisation.id,
        "stale_flags_limit_days": stale_flags_limit_days,
    }
    url = reverse("api-v1:projects:project-list")

    # When
    response = admin_client.post(url, data=data)

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert Project.objects.filter(name=project_name).count() == 1

    project = Project.objects.get(name=project_name)
    assert project.stale_flags_limit_days == stale_flags_limit_days

    assert log.events == [
        {
            "level": "info",
            "event": "project.created",
            "organisation__id": organisation.id,
            "project__id": project.id,
            "http__request__method": "POST",
            "http__route": "/api/v1/projects/",
            "user__id": str(admin_user.uuid),
        }
    ]

    assert (
        response.json()["migration_status"]
        == ProjectIdentityMigrationStatus.NOT_APPLICABLE.value
    )
    assert response.json()["use_edge_identities"] is False

    # and user is admin
    assert UserProjectPermission.objects.filter(
        user=admin_user, project__id=response.json()["id"], admin=True
    )

    # and they can get the project
    url = reverse("api-v1:projects:project-detail", args=[response.json()["id"]])
    get_project_response = admin_client.get(url)
    assert get_project_response.status_code == status.HTTP_200_OK


def test_create_project__admin_master_api_key_client__returns_201_and_creates_project(  # type: ignore[no-untyped-def]
    settings, organisation, admin_master_api_key_client, log
):
    # Given
    project_name = "project1"
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = None
    data = {"name": project_name, "organisation": organisation.id}
    url = reverse("api-v1:projects:project-list")

    # When
    response = admin_master_api_key_client.post(url, data=data)

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    project = Project.objects.get(name=project_name)
    assert log.events == [
        {
            "level": "info",
            "event": "project.created",
            "organisation__id": organisation.id,
            "project__id": project.id,
            "http__request__method": "POST",
            "http__route": "/api/v1/projects/",
        }
    ]
    assert (
        response.json()["migration_status"]
        == ProjectIdentityMigrationStatus.NOT_APPLICABLE.value
    )
    assert response.json()["use_edge_identities"] is False


@pytest.mark.parametrize(
    "client",
    [(lazy_fixture("admin_master_api_key_client")), (lazy_fixture("admin_client"))],
)
def test_update_project__valid_data__returns_200_and_updates_project(
    client: APIClient,
    project: Project,
    organisation: Organisation,
    enterprise_subscription: Subscription,
) -> None:
    # Given
    new_name = "New project name"
    new_stale_flags_limit_days = 15

    data = {
        "name": new_name,
        "organisation": organisation.id,
        "stale_flags_limit_days": new_stale_flags_limit_days,
    }
    url = reverse("api-v1:projects:project-detail", args=[project.id])

    # When
    response = client.put(url, data=data)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["name"] == new_name
    assert response.json()["stale_flags_limit_days"] == new_stale_flags_limit_days


def test_update_project__different_organisation__does_not_change_organisation(
    admin_client: APIClient,
    project: Project,
    organisation: Organisation,
    organisation_two: Organisation,
) -> None:
    # Given
    new_name = "New project name"

    data = {
        "name": new_name,
        "organisation": organisation_two.id,
    }
    url = reverse("api-v1:projects:project-detail", args=[project.id])

    # When
    response = admin_client.put(url, data=data)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["name"] == new_name
    assert response.json()["organisation"] == organisation.id


@pytest.mark.parametrize(
    "client",
    [(lazy_fixture("admin_master_api_key_client")), (lazy_fixture("admin_client"))],
)
def test_list_project_permissions__valid_client__returns_all_permissions(
    client: APIClient, project: Project
) -> None:
    # Given
    url = reverse("api-v1:projects:project-permissions")

    # When
    response = client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    # Hard code how many permissions we expect there to be.
    assert len(response.json()) == 10

    returned_supported_permissions = [
        permission["key"]
        for permission in response.json()
        if permission["supports_tag"] is True
    ]
    assert set(returned_supported_permissions) == set(TAG_SUPPORTED_PERMISSIONS)


def test_my_permissions__master_api_key_client__returns_400(  # type: ignore[no-untyped-def]
    admin_master_api_key_client, project, organisation
):
    # Given
    url = reverse("api-v1:projects:project-my-permissions", args=[project.id])

    # When
    response = admin_master_api_key_client.get(url)

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert (
        response.json()["detail"]
        == "This endpoint can only be used with a user and not Master API Key"
    )


def test_create_project__plan_limit_reached__returns_403(
    organisation: Organisation,
    admin_master_api_key_client: APIClient,
    settings: SettingsWrapper,
    log: StructuredLogCapture,
) -> None:
    # Given
    for i in range(settings.MAX_PROJECTS_IN_FREE_PLAN):
        Project.objects.create(name=f"Project {i}", organisation=organisation)

    # When
    response = admin_master_api_key_client.post(
        "/api/v1/projects/",
        data={"name": "one too many", "organisation": organisation.id},
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert response.json() == {
        "detail": "You do not have permission to perform this action."
    }

    assert log.events == [
        {
            "level": "info",
            "event": "resource.create_failed",
            "organisation__id": organisation.id,
            "resource__type": "project",
            "reason": "project_limit_reached",
            "field": None,
            "http__request__method": "POST",
            "http__route": "/api/v1/projects/",
        }
    ]


def test_create_project__user_not_organisation_admin__returns_403(
    organisation: Organisation,
    staff_user: FFAdminUser,
    staff_client: APIClient,
    log: StructuredLogCapture,
) -> None:
    # Given

    project_name = "project1"
    data = {"name": project_name, "organisation": organisation.id}
    url = reverse("api-v1:projects:project-list")

    # When
    response = staff_client.post(url, data=data)

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert (
        response.json()["detail"]
        == "You do not have permission to perform this action."
    )

    assert log.events == [
        {
            "level": "info",
            "event": "resource.create_failed",
            "resource__type": "project",
            "reason": "permission_denied",
            "field": None,
            "http__request__method": "POST",
            "http__route": "/api/v1/projects/",
            "user__id": str(staff_user.uuid),
        }
    ]


def test_create_project__user_with_create_project_permission__returns_201(
    staff_user: FFAdminUser,
    staff_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    url = reverse("api-v1:projects:project-list")

    user_permission = UserOrganisationPermission.objects.create(
        organisation=organisation, user=staff_user
    )
    user_permission.permissions.add(
        OrganisationPermissionModel.objects.get(key=CREATE_PROJECT)
    )
    # When
    response = staff_client.post(
        url,
        data={"name": "some proj", "organisation": organisation.id},
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED


def test_create_project__restricted_to_admin__returns_403(
    staff_user: FFAdminUser,
    staff_client: APIClient,
    organisation: Organisation,
) -> None:
    # Given
    new_organisation = Organisation.objects.create(
        name="New org", restrict_project_create_to_admin=True
    )
    user_permission = UserOrganisationPermission.objects.create(
        organisation=new_organisation, user=staff_user
    )
    create_project_permission = OrganisationPermissionModel.objects.get(
        key=CREATE_PROJECT
    )
    user_permission.permissions.add(create_project_permission)
    user_permission.save()
    url = reverse("api-v1:projects:project-list")

    # When
    response = staff_client.post(
        url,
        data={"name": "some proj", "organisation": new_organisation.id},
    )

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_project__user_with_view_permission__returns_200(
    staff_user: FFAdminUser,
    staff_client: APIClient,
    organisation: Organisation,
    project: Project,
    with_project_permissions: WithProjectPermissionsCallable,
) -> None:
    # Given
    with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    url = reverse("api-v1:projects:project-detail", args=[project.id])

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK


def test_my_permissions__user_with_view_permission__returns_200(
    staff_client: APIClient,
    project: Project,
    with_project_permissions: WithProjectPermissionsCallable,
) -> None:
    # Given
    with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    url = reverse("api-v1:projects:project-my-permissions", args=[project.id])

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK


def test_list_user_permissions__admin_client__returns_permissions(
    admin_client: APIClient,
    project: Project,
    with_project_permissions: WithProjectPermissionsCallable,
) -> None:
    # Given
    with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    url = reverse("api-v1:projects:project-user-permissions-list", args=[project.id])

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) == 1


def test_create_user_permission__valid_data__returns_201_and_creates_permission(
    staff_user: FFAdminUser,
    admin_client: APIClient,
    project: Project,
) -> None:
    # Given
    data = {
        "user": staff_user.id,
        "permissions": [VIEW_PROJECT, CREATE_ENVIRONMENT],
        "admin": False,
    }
    url = reverse("api-v1:projects:project-user-permissions-list", args=[project.id])
    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert sorted(response.json()["permissions"]) == sorted(data["permissions"])  # type: ignore[call-overload]

    assert UserProjectPermission.objects.filter(
        user=staff_user, project=project
    ).exists()
    user_project_permission = UserProjectPermission.objects.get(
        user=staff_user, project=project
    )
    assert user_project_permission.permissions.count() == 2


def test_update_user_permission__valid_data__returns_200_and_updates_permission(
    with_project_permissions: WithProjectPermissionsCallable,
    project: Project,
    admin_client: APIClient,
) -> None:
    # Given
    upp = with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    data = {"permissions": [CREATE_FEATURE]}
    url = reverse(
        "api-v1:projects:project-user-permissions-detail",
        args=[project.id, upp.id],
    )

    # When
    response = admin_client.patch(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK

    upp.refresh_from_db()
    assert CREATE_FEATURE in upp.permissions.values_list("key", flat=True)


def test_delete_user_permission__existing_permission__returns_204_and_deletes(
    with_project_permissions: WithProjectPermissionsCallable,
    project: Project,
    admin_client: APIClient,
) -> None:
    # Given
    upp = with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    url = reverse(
        "api-v1:projects:project-user-permissions-detail",
        args=[project.id, upp.id],
    )

    # When
    response = admin_client.delete(url)

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not UserProjectPermission.objects.filter(id=upp.id).exists()


def test_list_user_group_permissions__existing_group__returns_permissions(
    project: Project,
    admin_client: APIClient,
    organisation: Organisation,
    staff_user: FFAdminUser,
) -> None:
    # Given
    user_permission_group = UserPermissionGroup.objects.create(
        name="Test group", organisation=organisation
    )
    user_permission_group.users.add(staff_user)
    upgpp = UserPermissionGroupProjectPermission.objects.create(
        group=user_permission_group, project=project
    )
    upgpp.permissions.set([ProjectPermissionModel.objects.get(key=VIEW_PROJECT)])

    url = reverse(
        "api-v1:projects:project-user-group-permissions-list",
        args=[project.id],
    )
    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) == 1


def test_create_user_group_permission__valid_data__returns_201_and_creates_permission(
    organisation: Organisation,
    project: Project,
    staff_user: FFAdminUser,
    admin_client: APIClient,
) -> None:
    # Given
    new_group = UserPermissionGroup.objects.create(
        name="New group", organisation=organisation
    )
    new_group.users.add(staff_user)
    data = {
        "group": new_group.id,
        "permissions": [VIEW_PROJECT, CREATE_ENVIRONMENT],
        "admin": False,
    }
    url = reverse(
        "api-v1:projects:project-user-group-permissions-list",
        args=[project.id],
    )

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED
    assert sorted(response.json()["permissions"]) == sorted(data["permissions"])  # type: ignore[call-overload]

    assert UserPermissionGroupProjectPermission.objects.filter(
        group=new_group, project=project
    ).exists()
    user_group_project_permission = UserPermissionGroupProjectPermission.objects.get(
        group=new_group, project=project
    )
    assert user_group_project_permission.permissions.count() == 2


def test_update_user_group_permission__valid_data__returns_200_and_updates_permission(
    admin_client: APIClient,
    project: Project,
    staff_user: FFAdminUser,
    organisation: Organisation,
) -> None:
    # Given
    user_permission_group = UserPermissionGroup.objects.create(
        name="Test group", organisation=organisation
    )
    user_permission_group.users.add(staff_user)
    upgpp = UserPermissionGroupProjectPermission.objects.create(
        group=user_permission_group, project=project
    )
    upgpp.permissions.set([ProjectPermissionModel.objects.get(key=VIEW_PROJECT)])

    url = reverse(
        "api-v1:projects:project-user-group-permissions-detail",
        args=[project.id, upgpp.id],
    )
    data = {"permissions": [CREATE_FEATURE]}

    # When
    response = admin_client.patch(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_200_OK

    upgpp.refresh_from_db()
    assert CREATE_FEATURE in upgpp.permissions.values_list("key", flat=True)


def test_delete_user_group_permission__existing_permission__returns_204_and_deletes(
    admin_client: APIClient,
    project: Project,
    staff_user: FFAdminUser,
    organisation: Organisation,
) -> None:
    # Given
    user_permission_group = UserPermissionGroup.objects.create(
        name="Test group", organisation=organisation
    )
    user_permission_group.users.add(staff_user)
    upgpp = UserPermissionGroupProjectPermission.objects.create(
        group=user_permission_group, project=project
    )
    upgpp.permissions.set([ProjectPermissionModel.objects.get(key=VIEW_PROJECT)])

    url = reverse(
        "api-v1:projects:project-user-group-permissions-detail",
        args=[project.id, upgpp.id],
    )

    # When
    response = admin_client.delete(url)

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert not UserPermissionGroupProjectPermission.objects.filter(id=upgpp.id).exists()


def test_migrate_to_edge__valid_project__returns_202_and_triggers_migration(  # type: ignore[no-untyped-def]
    admin_client, project, mocker, settings
):
    # Given
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = "some_table"
    mocked_identity_migrator = mocker.patch("projects.views.IdentityMigrator")

    url = reverse("api-v1:projects:project-migrate-to-edge", args=[project.id])

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_202_ACCEPTED
    mocked_identity_migrator.assert_called_once_with(project.id)
    mocked_identity_migrator.return_value.trigger_migration.assert_called_once()


def test_migrate_to_edge__can_migrate_is_false__returns_400(  # type: ignore[no-untyped-def]
    admin_client, project, mocker, settings
):
    # Given
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = "some_table"
    mocked_identity_migrator = mocker.patch("projects.views.IdentityMigrator")
    mocked_identity_migrator.return_value.can_migrate = False

    url = reverse("api-v1:projects:project-migrate-to-edge", args=[project.id])

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    mocked_identity_migrator.assert_called_once_with(project.id)
    mocked_identity_migrator.return_value.trigger_migration.assert_not_called()


def test_migrate_to_edge__too_many_identities__returns_400(  # type: ignore[no-untyped-def]
    admin_client, project, mocker, settings, identity, environment
):
    # Given
    Identity.objects.create(environment=environment, identifier="identity2")
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = "some_table"
    settings.MAX_SELF_MIGRATABLE_IDENTITIES = 1
    mocked_identity_migrator = mocker.patch("projects.views.IdentityMigrator")

    url = reverse("api-v1:projects:project-migrate-to-edge", args=[project.id])

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Too many identities; Please contact support"
    mocked_identity_migrator.assert_not_called()


def test_migrate_to_edge__too_many_features__returns_400(  # type: ignore[no-untyped-def]
    admin_client, project, mocker, environment, feature, multivariate_feature, settings
):
    # Given
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = "some_table"
    project.max_features_allowed = 1
    project.save()

    mocked_identity_migrator = mocker.patch("projects.views.IdentityMigrator")

    url = reverse("api-v1:projects:project-migrate-to-edge", args=[project.id])

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Project is too large; Please contact support"
    mocked_identity_migrator.assert_not_called()


def test_migrate_to_edge__too_many_segments__returns_400(  # type: ignore[no-untyped-def]
    admin_client,
    project,
    mocker,
    environment,
    feature,
    settings,
    feature_based_segment,
    segment,
):
    # Given
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = "some_table"
    project.max_segments_allowed = 1
    project.save()

    mocked_identity_migrator = mocker.patch("projects.views.IdentityMigrator")

    url = reverse("api-v1:projects:project-migrate-to-edge", args=[project.id])

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Project is too large; Please contact support"
    mocked_identity_migrator.assert_not_called()


def test_migrate_to_edge__too_many_segment_overrides__returns_400(  # type: ignore[no-untyped-def]
    admin_client,
    project,
    mocker,
    environment,
    feature,
    settings,
    feature_segment,
    multivariate_feature,
    segment,
):
    # Given
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = "some_table"
    project.max_segment_overrides_allowed = 1
    project.save()

    # let's create another feature segment
    FeatureSegment.objects.create(
        feature=multivariate_feature, segment=segment, environment=environment
    )
    mocked_identity_migrator = mocker.patch("projects.views.IdentityMigrator")

    url = reverse("api-v1:projects:project-migrate-to-edge", args=[project.id])

    # When
    response = admin_client.post(url)

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json()["detail"] == "Project is too large; Please contact support"
    mocked_identity_migrator.assert_not_called()


def test_list_projects__uuid_filter__returns_matching_project(  # type: ignore[no-untyped-def]
    admin_client, project, mocker, settings, organisation
):
    # Given
    # another project
    Project.objects.create(name="Other project", organisation=organisation)

    base_url = reverse("api-v1:projects:project-list")
    url = f"{base_url}?uuid={project.uuid}"

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) == 1
    assert response.json()[0]["uuid"] == str(project.uuid)


def test_list_projects__non_numeric_organisation__returns_400(  # type: ignore[no-untyped-def]
    admin_client,
):
    # Given
    base_url = reverse("api-v1:projects:project-list")
    url = f"{base_url}?organisation=A60ZG9cp5WC53RRZHDkIlUiWuAL57Jhi"

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.parametrize(
    "client",
    [(lazy_fixture("admin_master_api_key_client")), (lazy_fixture("admin_client"))],
)
def test_get_project_by_uuid__existing_project__returns_project(  # type: ignore[no-untyped-def]
    client, project, mocker, settings, organisation
):
    # Given
    url = reverse("api-v1:projects:project-get-by-uuid", args=[str(project.uuid)])

    # When
    response = client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["uuid"] == str(project.uuid)


@pytest.mark.parametrize(
    "subscription, can_update_realtime",
    [
        (lazy_fixture("free_subscription"), False),
        (lazy_fixture("startup_subscription"), False),
        (lazy_fixture("scale_up_subscription"), False),
        (lazy_fixture("enterprise_subscription"), True),
    ],
)
def test_enable_realtime_updates__subscription_tier__returns_expected_value(  # type: ignore[no-untyped-def]
    admin_client: APIClient,
    project: Project,
    organisation: Organisation,
    subscription: Subscription,
    can_update_realtime: bool,
):
    # Given
    url = reverse("api-v1:projects:project-detail", args=[project.id])

    data = {
        "name": project.name,
        "organisation": organisation.id,
        "enable_realtime_updates": True,
    }

    # When
    response = admin_client.put(url, data=data)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["uuid"] == str(project.uuid)
    assert response.json()["enable_realtime_updates"] is can_update_realtime


@pytest.mark.parametrize(
    "client",
    [(lazy_fixture("admin_master_api_key_client")), (lazy_fixture("admin_client"))],
)
def test_update_project__read_only_fields__does_not_update_read_only_fields(  # type: ignore[no-untyped-def]
    client, project, mocker, settings, organisation
):
    # Given
    url = reverse("api-v1:projects:project-detail", args=[project.id])
    feature_name_regex = r"^[a-zA-Z0-9_]+$"
    data = {
        "name": project.name,
        "organisation": organisation.id,
        "only_allow_lower_case_feature_names": False,
        "feature_name_regex": feature_name_regex,
        # read only fields should not be updated
        "enable_dynamo_db": not project.enable_dynamo_db,
        "edge_v2_migration_status": project.edge_v2_migration_status + "random-string",
    }

    # When
    response = client.put(url, data=data)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["only_allow_lower_case_feature_names"] is False
    assert response.json()["feature_name_regex"] == feature_name_regex
    assert response.json()["enable_dynamo_db"] == project.enable_dynamo_db
    assert (
        response.json()["edge_v2_migration_status"] == project.edge_v2_migration_status
    )


@pytest.mark.parametrize(
    "client",
    (lazy_fixture("admin_client"), lazy_fixture("admin_master_api_key_client")),
)
def test_list_projects__existing_project__returns_project_data(client, organisation):  # type: ignore[no-untyped-def]
    # Given
    list_url = reverse("api-v1:projects:project-list")

    project_name = "Test project"
    hide_disabled_flags = False
    enable_dynamo_db = False
    prevent_flag_defaults = True
    enable_realtime_updates = False
    only_allow_lower_case_feature_names = True

    Project.objects.create(
        name=project_name,
        organisation=organisation,
        hide_disabled_flags=hide_disabled_flags,
        enable_dynamo_db=enable_dynamo_db,
        prevent_flag_defaults=prevent_flag_defaults,
        enable_realtime_updates=enable_realtime_updates,
        only_allow_lower_case_feature_names=only_allow_lower_case_feature_names,
    )

    # When
    response = client.get(list_url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()[0]["name"] == project_name
    assert response.json()[0]["hide_disabled_flags"] is hide_disabled_flags
    assert response.json()[0]["enable_dynamo_db"] is enable_dynamo_db
    assert response.json()[0]["prevent_flag_defaults"] is prevent_flag_defaults
    assert response.json()[0]["enable_realtime_updates"] is enable_realtime_updates
    assert (
        response.json()[0]["only_allow_lower_case_feature_names"]
        is only_allow_lower_case_feature_names
    )
    assert "max_segments_allowed" not in response.json()[0].keys()
    assert "max_features_allowed" not in response.json()[0].keys()
    assert "max_segment_overrides_allowed" not in response.json()[0].keys()
    assert "total_features" not in response.json()[0].keys()
    assert "total_segments" not in response.json()[0].keys()


@pytest.mark.parametrize(
    "client",
    (lazy_fixture("admin_client"), lazy_fixture("admin_master_api_key_client")),
)
def test_get_project__with_features_and_segments__returns_detailed_data(
    client: APIClient, organisation: Organisation, project: Project
) -> None:
    # Given
    url = reverse("api-v1:projects:project-detail", args=[project.id])

    num_features = 5
    num_segments = 7

    for i in range(num_features):
        Feature.objects.create(name=f"feature_{i}", project=project)

    for i in range(num_segments):
        Segment.objects.create(name=f"feature_{i}", project=project)

    # When
    response = client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    response_json = response.json()
    assert response_json["name"] == project.name
    assert response_json["max_segments_allowed"] == 500
    assert response_json["max_features_allowed"] == 1000
    assert response_json["max_segment_overrides_allowed"] == 2000
    assert response_json["total_features"] == num_features
    assert response_json["total_segments"] == num_segments
    assert response_json["show_edge_identity_overrides_for_feature"] is False


def test_delete_project__existing_project__calls_cascade_delete(
    admin_client: APIClient,
    project: Project,
    mocker: MockerFixture,
    settings: SettingsWrapper,
) -> None:
    # Given
    settings.TASK_RUN_METHOD = TaskRunMethod.SYNCHRONOUSLY

    url = reverse("api-v1:projects:project-detail", args=[project.id])
    mocked_handle_cascade_delete = mocker.patch("projects.models.handle_cascade_delete")

    # When
    response = admin_client.delete(url)

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    mocked_handle_cascade_delete.delay.assert_called_once_with(
        kwargs={"project_id": project.id}
    )


def test_create_project__duplicate_name__returns_400(
    admin_client: APIClient,
    project: Project,
    log: StructuredLogCapture,
) -> None:
    # Given
    data = {
        "name": project.name,
        "organisation": project.organisation_id,
    }
    url = reverse("api-v1:projects:project-list")

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == {
        "non_field_errors": ["A project with this name already exists."]
    }
    assert [
        (event["resource__type"], event["reason"], event["field"])
        for event in log.events
    ] == [("project", "unique", None)]


def test_create_project__duplicate_name_different_organisation__returns_201(
    admin_user: FFAdminUser,
    admin_client: APIClient,
    project: Project,
    organisation_two: Organisation,
) -> None:
    # Given
    assert project.organisation != organisation_two
    admin_user.add_organisation(organisation_two, OrganisationRole.ADMIN)

    data = {
        "name": project.name,
        "organisation": organisation_two.id,
    }
    url = reverse("api-v1:projects:project-list")

    # When
    response = admin_client.post(
        url, data=json.dumps(data), content_type="application/json"
    )

    # Then
    assert response.status_code == status.HTTP_201_CREATED


def test_get_detailed_permissions__own_user__returns_permissions(
    staff_client: APIClient,
    with_project_permissions: WithProjectPermissionsCallable,
    project: Project,
    staff_user: FFAdminUser,
) -> None:
    # Given
    with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    url = reverse(
        "api-v1:projects:project-user-detailed-permissions",
        args=[project.id, staff_user.id],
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
            "permission_key": "VIEW_PROJECT",
            "is_directly_granted": True,
            "derived_from": {"groups": [], "roles": []},
        }
    ]


def test_get_detailed_permissions__other_user__returns_403(
    staff_client: APIClient,
    with_project_permissions: WithProjectPermissionsCallable,
    project: Project,
    admin_user: FFAdminUser,
) -> None:
    # Given
    with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    url = reverse(
        "api-v1:projects:project-user-detailed-permissions",
        args=[project.id, admin_user.id],
    )

    # When
    response = staff_client.get(url)

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


def test_get_detailed_permissions__admin_viewing_other_user__returns_permissions(
    admin_client: APIClient,
    with_project_permissions: WithProjectPermissionsCallable,
    project: Project,
    admin_user: FFAdminUser,
    staff_user: FFAdminUser,
) -> None:
    # Given
    with_project_permissions([VIEW_PROJECT])  # type: ignore[call-arg]
    url = reverse(
        "api-v1:projects:project-user-detailed-permissions",
        args=[project.id, staff_user.id],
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
            "permission_key": "VIEW_PROJECT",
            "is_directly_granted": True,
            "derived_from": {"groups": [], "roles": []},
        }
    ]


def test_update_project__set_enforce_feature_owners__succeeds(
    admin_client: APIClient,
    project: Project,
    organisation: Organisation,
) -> None:
    # Given
    assert project.enforce_feature_owners is False
    url = reverse("api-v1:projects:project-detail", args=[project.id])
    data = {
        "name": project.name,
        "organisation": organisation.id,
        "enforce_feature_owners": True,
    }

    # When
    response = admin_client.patch(
        url,
        data=json.dumps(data),
        content_type="application/json",
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["enforce_feature_owners"] is True
    project.refresh_from_db()
    assert project.enforce_feature_owners is True


def test_list_projects__default_enforce_feature_owners__returns_false(
    admin_client: APIClient,
    project: Project,
) -> None:
    # Given
    url = reverse("api-v1:projects:project-list")

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()) > 0
    assert "enforce_feature_owners" in response.json()[0]
    assert response.json()[0]["enforce_feature_owners"] is False
