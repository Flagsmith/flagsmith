from typing import Any

import pytest
from common.environments.permissions import UPDATE_FEATURE_STATE, VIEW_ENVIRONMENT
from pytest_structlog import StructuredLogCapture
from rest_framework.test import APIClient

from features.dependencies.serializers import MAX_DEPENDENCY_CHANGES
from features.models import Feature
from organisations.models import Organisation
from tests.integration.types import AddFeaturePrerequisiteFixture
from tests.types import CaptureAuditLogsFixture, WithEnvironmentPermissionsCallable
from users.models import FFAdminUser

pytestmark = pytest.mark.usefixtures("versioned_environment")


def _changes_url(environment_api_key: str) -> str:
    return (
        f"/api/v1/environments/{environment_api_key}/feature-dependency-graph/changes/"
    )


def _change(feature: Feature, prerequisite: Feature) -> dict[str, int]:
    return {"feature_id": feature.id, "prerequisite_feature_id": prerequisite.id}


def _live_edges(client: APIClient, environment_api_key: str) -> set[tuple[str, str]]:
    response = client.get(
        f"/api/v1/environments/{environment_api_key}/feature-dependency-graph/",
    )
    return {
        (edge["feature"]["name"], edge["prerequisite"]["name"])
        for edge in response.json()["edges"]
    }


def _response_edges(body: dict[str, Any]) -> set[tuple[str, str]]:
    return {
        (edge["feature"]["name"], edge["prerequisite"]["name"])
        for edge in body["edges"]
    }


def test_apply_dependency_changes__additions_and_removals__responds_200_with_graph(
    add_feature_prerequisite: AddFeaturePrerequisiteFixture,
    admin_client: APIClient,
    environment_api_key: str,
    log: StructuredLogCapture,
    organisation: int,
    project: int,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    payments = Feature.objects.create(name="payments", project_id=project)
    inventory = Feature.objects.create(name="inventory", project_id=project)
    fraud = Feature.objects.create(name="fraud", project_id=project)
    add_feature_prerequisite(environment_api_key, checkout.id, payments.id)

    # When
    response = admin_client.post(
        _changes_url(environment_api_key),
        {
            "remove": [_change(checkout, payments)],
            "add": [_change(checkout, inventory), _change(fraud, payments)],
        },
        format="json",
    )

    # Then
    assert response.status_code == 200
    assert _response_edges(response.json()) == {
        ("checkout", "inventory"),
        ("fraud", "payments"),
    }
    assert response.json()["summary"]["relationship_count"] == 2
    assert _live_edges(admin_client, environment_api_key) == {
        ("checkout", "inventory"),
        ("fraud", "payments"),
    }
    assert log.has(
        "dependencies.batch_applied",
        level="info",
        organisation__id=organisation,
        project__id=project,
        environment__key=environment_api_key,
        additions__count=2,
        removals__count=1,
        change_request__id=None,
    )


def test_apply_dependency_changes__prerequisite_freed_in_same_batch__responds_200(
    add_feature_prerequisite: AddFeaturePrerequisiteFixture,
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    payments = Feature.objects.create(name="payments", project_id=project)
    inventory = Feature.objects.create(name="inventory", project_id=project)
    add_feature_prerequisite(environment_api_key, payments.id, inventory.id)

    # When
    response = admin_client.post(
        _changes_url(environment_api_key),
        {
            "add": [_change(checkout, payments)],
            "remove": [_change(payments, inventory)],
        },
        format="json",
    )

    # Then
    assert response.status_code == 200
    assert _live_edges(admin_client, environment_api_key) == {
        ("checkout", "payments"),
    }


def test_apply_dependency_changes__later_change_refused__responds_400_rolling_back_all(
    add_feature_prerequisite: AddFeaturePrerequisiteFixture,
    admin_client: APIClient,
    capture_audit_logs: CaptureAuditLogsFixture,
    environment_api_key: str,
    log: StructuredLogCapture,
    project: int,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    payments = Feature.objects.create(name="payments", project_id=project)
    inventory = Feature.objects.create(name="inventory", project_id=project)
    fraud = Feature.objects.create(name="fraud", project_id=project)
    add_feature_prerequisite(environment_api_key, fraud.id, inventory.id)

    # When
    with capture_audit_logs() as audit_logs:
        response = admin_client.post(
            _changes_url(environment_api_key),
            {
                "remove": [_change(fraud, inventory)],
                "add": [_change(checkout, payments), _change(payments, inventory)],
            },
            format="json",
        )

    # Then
    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "feature_is_prerequisite"
    assert body["message"] == (
        'The feature "payments" is already a prerequisite for the feature "checkout".'
    )
    assert body["operation"] == {
        "index": 2,
        "action": "add",
        "feature_id": payments.id,
        "prerequisite_feature_id": inventory.id,
    }
    assert _live_edges(admin_client, environment_api_key) == {("fraud", "inventory")}
    assert list(audit_logs) == []
    assert log.has(
        "dependencies.batch_apply_failed",
        level="info",
        operations__count=3,
        failed_operation__index=2,
    )
    assert not log.has("dependencies.batch_applied")


def test_apply_dependency_changes__removal_no_longer_live__responds_404_naming_it(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    payments = Feature.objects.create(name="payments", project_id=project)

    # When
    response = admin_client.post(
        _changes_url(environment_api_key),
        {"remove": [_change(checkout, payments)]},
        format="json",
    )

    # Then
    assert response.status_code == 404
    assert response.json() == {
        "code": "dependency_not_found",
        "message": 'The feature "checkout" does not depend on the feature "payments".',
        "operation": {
            "index": 0,
            "action": "remove",
            "feature_id": checkout.id,
            "prerequisite_feature_id": payments.id,
        },
    }


def test_apply_dependency_changes__addition_already_live__responds_400_naming_it(
    add_feature_prerequisite: AddFeaturePrerequisiteFixture,
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    payments = Feature.objects.create(name="payments", project_id=project)
    add_feature_prerequisite(environment_api_key, checkout.id, payments.id)

    # When
    response = admin_client.post(
        _changes_url(environment_api_key),
        {"add": [_change(checkout, payments)]},
        format="json",
    )

    # Then
    assert response.status_code == 400
    assert response.json()["code"] == "dependency_exists"
    assert response.json()["operation"]["index"] == 0
    assert _live_edges(admin_client, environment_api_key) == {("checkout", "payments")}


def test_apply_dependency_changes__prerequisite_is_self__responds_400_naming_it(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)

    # When
    response = admin_client.post(
        _changes_url(environment_api_key),
        {"add": [_change(checkout, checkout)]},
        format="json",
    )

    # Then
    assert response.status_code == 400
    assert response.json() == {
        "code": "prerequisite_is_self",
        "message": "A feature cannot depend on itself.",
        "operation": {
            "index": 0,
            "action": "add",
            "feature_id": checkout.id,
            "prerequisite_feature_id": checkout.id,
        },
    }


@pytest.mark.parametrize(
    "build_payload, expected_error",
    [
        (lambda a, b, c: {}, "Provide at least one change."),
        (lambda a, b, c: {"add": [], "remove": []}, "Provide at least one change."),
        (
            lambda a, b, c: {"add": [_change(a, b), _change(a, b)]},
            "Provide each change only once.",
        ),
        (
            lambda a, b, c: {"remove": [_change(a, b), _change(a, b)]},
            "Provide each change only once.",
        ),
        (
            lambda a, b, c: {"add": [_change(a, b)], "remove": [_change(a, b)]},
            "Cannot both add and remove the same dependency.",
        ),
        (
            lambda a, b, c: {
                "add": [
                    {"feature_id": a.id + i, "prerequisite_feature_id": b.id}
                    for i in range(MAX_DEPENDENCY_CHANGES + 1)
                ]
            },
            f"Provide at most {MAX_DEPENDENCY_CHANGES} changes at once.",
        ),
    ],
)
def test_apply_dependency_changes__invalid_payload__responds_400_with_error(
    admin_client: APIClient,
    environment_api_key: str,
    project: int,
    build_payload: Any,
    expected_error: str,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    payments = Feature.objects.create(name="payments", project_id=project)
    inventory = Feature.objects.create(name="inventory", project_id=project)

    # When
    response = admin_client.post(
        _changes_url(environment_api_key),
        build_payload(checkout, payments, inventory),
        format="json",
    )

    # Then
    assert response.status_code == 400
    assert response.json() == {"non_field_errors": [expected_error]}
    assert _live_edges(admin_client, environment_api_key) == set()


def test_apply_dependency_changes__feature_from_another_project__responds_404(
    admin_client: APIClient,
    environment_api_key: str,
    organisation: int,
    project: int,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    other_project_feature = Feature.objects.create(
        name="payments",
        project=Organisation.objects.get(id=organisation).projects.create(
            name="Other project"
        ),
    )

    # When
    response = admin_client.post(
        _changes_url(environment_api_key),
        {"add": [_change(checkout, other_project_feature)]},
        format="json",
    )

    # Then
    assert response.status_code == 404
    assert _live_edges(admin_client, environment_api_key) == set()


def test_apply_dependency_changes__missing_manage_segment_overrides_permission__responds_403(
    environment: int,
    environment_api_key: str,
    organisation: int,
    project: int,
    staff_client: APIClient,
    staff_user: FFAdminUser,
    with_environment_permissions: WithEnvironmentPermissionsCallable,
) -> None:
    # Given
    checkout = Feature.objects.create(name="checkout", project_id=project)
    payments = Feature.objects.create(name="payments", project_id=project)
    staff_user.add_organisation(Organisation.objects.get(id=organisation))
    with_environment_permissions(
        [VIEW_ENVIRONMENT, UPDATE_FEATURE_STATE], environment, False
    )

    # When
    response = staff_client.post(
        _changes_url(environment_api_key),
        {"add": [_change(checkout, payments)]},
        format="json",
    )

    # Then
    assert response.status_code == 403
    assert response.json() == {
        "code": "permission_denied",
        "message": 'The permission "Manage segment overrides" is necessary to manage feature dependencies.',
    }
