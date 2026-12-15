import typing
from datetime import timedelta

import pytest
from django.db.models import Model
from django.urls import reverse
from django.utils import timezone
from mypy_boto3_dynamodb.service_resource import Table
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from rest_framework import status
from rest_framework.test import APIClient

from audit.constants import ENVIRONMENT_FEATURE_VERSION_PUBLISHED_MESSAGE
from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from audit.views import AllAuditLogViewSet
from edge_api.identities.tasks import generate_audit_log_records
from edge_api.identities.types import FeatureStateChangeDetails
from environments.models import Environment
from features.models import Feature
from features.versioning.models import EnvironmentFeatureVersion
from organisations.models import Organisation, OrganisationRole
from organisations.subscriptions.metadata import BaseSubscriptionMetadata
from projects.models import Project
from users.models import FFAdminUser


@pytest.fixture(autouse=True)
def subscription_metadata(mocker: MockerFixture) -> None:
    metadata = BaseSubscriptionMetadata(
        audit_log_visibility_days=None,
    )
    mocker.patch(
        "organisations.models.Subscription.get_subscription_metadata",
        return_value=metadata,
    )
    return metadata  # type: ignore[return-value]


def test_list_audit_log__filter_by_environments__returns_matching_logs(
    admin_client: APIClient, project: Project, environment: Environment
) -> None:
    # Given
    audit_env = Environment.objects.create(name="env_n", project=project)

    AuditLog.objects.create(project=project)
    AuditLog.objects.create(project=project, environment=environment)
    AuditLog.objects.create(project=project, environment=audit_env)

    url = reverse("api-v1:audit-list")
    # When
    response = admin_client.get(
        url,
        {"project": project.id, "environments": [audit_env.id]},  # type: ignore[arg-type]
    )
    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["count"] == 1
    assert response.json()["results"][0]["environment"]["id"] == audit_env.id


def test_list_audit_log__filter_by_log_text__returns_matching_logs(
    admin_client: APIClient, project: Project, environment: Environment
) -> None:
    # Given
    flag_state_updated_log = "Flag state updated"
    flag_state_deleted_log = "flag state deleted"

    AuditLog.objects.create(project=project, log="New flag created")
    AuditLog.objects.create(project=project, log=flag_state_updated_log)
    AuditLog.objects.create(project=project, log=flag_state_deleted_log)
    AuditLog.objects.create(project=project, log="New Environment Created")

    url = reverse("api-v1:audit-list")

    # When
    response = admin_client.get(url, {"project": project.id, "search": "flag state"})  # type: ignore[arg-type]

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["results"][0]["log"] == flag_state_deleted_log
    assert response.json()["results"][1]["log"] == flag_state_updated_log


def test_list_audit_log__search_shorter_than_3_characters__returns_400(
    admin_client: APIClient, project: Project
) -> None:
    # Given
    url = reverse("api-v1:audit-list")

    # When
    response = admin_client.get(url, {"project": project.id, "search": "ab"})  # type: ignore[arg-type]

    # Then
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert response.json() == {
        "search": ["Ensure this field has at least 3 characters."]
    }


def test_list_audit_log__search_exceeds_statement_timeout__returns_503(
    admin_client: APIClient,
    admin_user: FFAdminUser,
    project: Project,
    mocker: MockerFixture,
    log: StructuredLogCapture,
) -> None:
    # Given
    mocker.patch("audit.views.SEARCH_STATEMENT_TIMEOUT_MS", 1)
    AuditLog.objects.create(project=project, log="Flag state updated")
    mocker.patch.object(
        AllAuditLogViewSet,
        "_apply_visibility_limits",
        side_effect=lambda queryset: queryset.extra(where=["pg_sleep(0.1)::text = ''"]),
    )

    url = reverse("api-v1:audit-list")

    # When
    response = admin_client.get(url, {"project": project.id, "search": "flag state"})  # type: ignore[arg-type]

    # Then
    assert response.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
    assert response.json() == {
        "code": "statement_timeout",
        "message": "The request took too long to complete.",
    }
    assert log.events == [
        {
            "level": "warning",
            "event": "search.timed_out",
            "organisation__id": None,
            "project__id": str(project.id),
            "user__id": str(admin_user.uuid),
            "http__request__method": "GET",
            "http__route": "/api/v1/audit/",
        }
    ]


def test_list_audit_log__filter_by_project__returns_matching_logs(
    admin_client: APIClient,
    project: Project,
    environment: Environment,
    organisation: Organisation,
) -> None:
    # Given
    another_project = Project.objects.create(
        name="another_project", organisation=organisation
    )
    AuditLog.objects.create(project=project)
    AuditLog.objects.create(project=project, environment=environment)
    AuditLog.objects.create(project=another_project)

    url = reverse("api-v1:audit-list")

    # When
    response = admin_client.get(url, {"project": project.id})

    # Then
    assert response.json()["count"] == 2
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["results"][0]["project"]["id"] == project.id
    assert response.json()["results"][1]["project"]["id"] == project.id


@pytest.mark.parametrize("is_system_event", [True, False])
def test_list_audit_log__filter_by_is_system_event__returns_matching_logs(
    admin_client: APIClient,
    project: Project,
    environment: Environment,
    organisation: Organisation,
    is_system_event: bool,
) -> None:
    # Given
    AuditLog.objects.create(project=project, is_system_event=True)
    AuditLog.objects.create(
        project=project, environment=environment, is_system_event=False
    )

    # When
    response = admin_client.get("/api/v1/audit/", {"is_system_event": is_system_event})

    # Then
    assert response.json()["count"] == 1
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["results"][0]["is_system_event"] is is_system_event


def test_list_audit_log__regular_user__returns_empty(
    project: Project,
    environment: Environment,
    organisation: Organisation,
    django_user_model: typing.Type[Model],
    api_client: APIClient,
) -> None:
    # Given
    AuditLog.objects.create(environment=environment)
    url = reverse("api-v1:audit-list")
    user = django_user_model.objects.create(email="test@example.com")  # type: ignore[attr-defined]
    user.add_organisation(organisation)
    api_client.force_authenticate(user)

    # When
    response = api_client.get(url)

    # Then
    assert response.json()["count"] == 0


def test_list_audit_log__admin_of_another_organisation__returns_empty(
    api_client: APIClient,
    organisation: Organisation,
    project: Project,
    django_user_model: typing.Type[Model],
) -> None:
    # Given
    another_organisation = Organisation.objects.create(name="another organisation")
    user = django_user_model.objects.create(email="test@example.com")  # type: ignore[attr-defined]
    user.add_organisation(another_organisation, role=OrganisationRole.ADMIN)

    AuditLog.objects.create(project=project)
    url = reverse("api-v1:audit-list")

    api_client.force_authenticate(user)

    # When
    response = api_client.get(url)

    # Then
    assert response.json()["count"] == 0


def test_retrieve_audit_log__environment_feature_version_published__includes_required_fields(
    admin_client: APIClient,
    admin_user: FFAdminUser,
    environment_v2_versioning: Environment,
    feature: Feature,
) -> None:
    # Given
    new_version = EnvironmentFeatureVersion.objects.create(
        feature=feature,
        environment=environment_v2_versioning,
    )
    new_version.publish(published_by=admin_user)

    audit_log = (
        AuditLog.objects.filter(related_object_type=RelatedObjectType.EF_VERSION.name)
        .order_by("-created_date")
        .first()
    )
    url = reverse("api-v1:audit-detail", args=[audit_log.id])

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    response_json = response.json()
    assert response_json["related_object_uuid"] == str(new_version.uuid)
    assert response_json["related_object_type"] == RelatedObjectType.EF_VERSION.name
    assert (
        response_json["log"]
        == ENVIRONMENT_FEATURE_VERSION_PUBLISHED_MESSAGE % feature.name
    )


def test_list_audit_log_for_project__non_enterprise__limits_logs_returned(
    subscription_metadata: BaseSubscriptionMetadata,
    project: Project,
    admin_client: APIClient,
) -> None:
    # Given
    url = reverse("api-v1:projects:project-audit-list", args=[project.id])

    subscription_metadata.audit_log_visibility_days = 1

    now = timezone.now()
    two_days_ago = now - timedelta(days=2)

    AuditLog.objects.create(
        project=project, log="Something that happened today", created_date=now
    )
    AuditLog.objects.create(
        project=project,
        log="Something that happened 2 days ago",
        created_date=two_days_ago,
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    response_json = response.json()
    assert response_json["count"] == 1
    assert response_json["results"][0]["log"] == "Something that happened today"


def test_list_audit_log_for_organisation__non_enterprise__limits_logs_returned(
    subscription_metadata: BaseSubscriptionMetadata,
    organisation: Organisation,
    project: Project,
    admin_client: APIClient,
) -> None:
    # Given
    url = reverse("api-v1:organisations:audit-log-list", args=[organisation.id])

    subscription_metadata.audit_log_visibility_days = 1

    now = timezone.now()
    two_days_ago = now - timedelta(days=2)

    AuditLog.objects.create(
        project=project, log="Something that happened today", created_date=now
    )
    AuditLog.objects.create(
        project=project,
        log="Something that happened 2 days ago",
        created_date=two_days_ago,
    )

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK

    response_json = response.json()
    assert response_json["count"] == 1
    assert response_json["results"][0]["log"] == "Something that happened today"


def test_list_audit_log_for_organisation__multiple_projects__fetches_migration_status_once_per_project(
    admin_client: APIClient,
    organisation: Organisation,
    project: Project,
    settings: SettingsWrapper,
    mocker: MockerFixture,
    flagsmith_project_metadata_table: Table,
) -> None:
    # Given
    other_project = Project.objects.create(name="Other", organisation=organisation)
    settings.PROJECT_METADATA_TABLE_NAME_DYNAMO = flagsmith_project_metadata_table.name
    mocker.patch(
        "environments.dynamodb.types.project_metadata_table",
        flagsmith_project_metadata_table,
    )

    for _ in range(3):
        AuditLog.objects.create(project=project)
        AuditLog.objects.create(project=other_project)

    dynamodb_calls: list[str] = []
    flagsmith_project_metadata_table.meta.client.meta.events.register(
        "before-call.dynamodb",
        lambda model, **kwargs: dynamodb_calls.append(model.name),
    )

    # When
    response = admin_client.get(f"/api/v1/organisations/{organisation.id}/audit/")

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert len(dynamodb_calls) == 2


@pytest.mark.parametrize(
    ("changes", "expected_change_type", "expected_change_details"),
    [
        (
            {
                "change_type": "+",
                "new": {
                    "enabled": True,
                    "feature_state_value": "new-val",
                    "featurestate_uuid": "726c833a-5c9b-4c2c-954c-ddc46dd50bbb",
                    "feature": {"id": 1, "name": "test_feature", "type": "STANDARD"},
                },
            },
            "CREATE",
            [
                {"field": "enabled", "old": None, "new": True},
                {"field": "feature_state_value", "old": None, "new": "new-val"},
            ],
        ),
        (
            {
                "change_type": "~",
                "old": {
                    "enabled": False,
                    "feature_state_value": False,
                    "featurestate_uuid": "0729f130-8caa-4106-aa5c-95a6d15e820f",
                    "feature": {"id": 1, "name": "test_feature", "type": "STANDARD"},
                },
                "new": {
                    "enabled": True,
                    "feature_state_value": 0,
                    "featurestate_uuid": "0729f130-8caa-4106-aa5c-95a6d15e820f",
                    "feature": {"id": 1, "name": "test_feature", "type": "STANDARD"},
                },
            },
            "UPDATE",
            [
                {"field": "enabled", "old": False, "new": True},
                {"field": "feature_state_value", "old": False, "new": 0},
            ],
        ),
        (
            {
                "change_type": "-",
                "old": {
                    "enabled": True,
                    "feature_state_value": "deleted-val",
                    "featurestate_uuid": "80f6dbdd-97c0-47de-9333-cd1e1c100713",
                    "feature": {"id": 1, "name": "test_feature", "type": "STANDARD"},
                },
            },
            "DELETE",
            [
                {"field": "enabled", "old": True, "new": None},
                {"field": "feature_state_value", "old": "deleted-val", "new": None},
            ],
        ),
    ],
)
def test_retrieve_audit_log__edge_identity_override_changed__returns_change_type_and_details(
    admin_client: APIClient,
    environment: Environment,
    admin_user: FFAdminUser,
    changes: FeatureStateChangeDetails,
    expected_change_type: str,
    expected_change_details: list[dict[str, typing.Any]],
) -> None:
    # Given
    generate_audit_log_records(
        environment_api_key=environment.api_key,
        identifier="identifier",
        identity_uuid="a35a02f2-fefd-4932-8f5c-e84a0bf542c7",
        user_id=admin_user.id,
        changes={"feature_overrides": {"test_feature": changes}},
    )
    audit_log = AuditLog.objects.get(
        related_object_type=RelatedObjectType.EDGE_IDENTITY.name
    )
    url = reverse("api-v1:audit-detail", args=[audit_log.id])

    # When
    response = admin_client.get(url)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["change_type"] == expected_change_type
    change_details = response.json()["change_details"]
    assert change_details == expected_change_details
    assert [(type(item["old"]), type(item["new"])) for item in change_details] == [
        (type(item["old"]), type(item["new"])) for item in expected_change_details
    ]
