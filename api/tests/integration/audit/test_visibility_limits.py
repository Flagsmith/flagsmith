import pytest
from pytest_mock import MockerFixture
from rest_framework.test import APIClient

from audit.models import AuditLog
from organisations.subscriptions.metadata import BaseSubscriptionMetadata


@pytest.mark.parametrize(
    "path_template",
    [
        "/api/v1/projects/{project}/audit/",
        "/api/v1/organisations/{organisation}/audit/",
        "/api/v1/audit/?project={project}",
    ],
)
def test_get_logs__zero_day_visibility_limit__responds_403_with_plan_limit_message(
    admin_client: APIClient,
    mocker: MockerFixture,
    organisation: int,
    project: int,
    path_template: str,
) -> None:
    # Given
    AuditLog.objects.create(project_id=project, log="Flag `squeeze` created")
    mocker.patch(
        "organisations.models.Subscription.get_subscription_metadata",
        return_value=BaseSubscriptionMetadata(audit_log_visibility_days=0),
    )
    path = path_template.format(organisation=organisation, project=project)

    # When
    response = admin_client.get(path)

    # Then
    assert response.status_code == 403
    assert response.json() == {
        "detail": "Audit log visibility is disabled by your plan (0 days)."
    }


def test_retrieve_log__zero_day_visibility_limit__keeps_existing_not_found_behaviour(
    admin_client: APIClient,
    mocker: MockerFixture,
    project: int,
) -> None:
    # Given
    audit_log = AuditLog.objects.create(
        project_id=project, log="Flag `squeeze` created"
    )
    mocker.patch(
        "organisations.models.Subscription.get_subscription_metadata",
        return_value=BaseSubscriptionMetadata(audit_log_visibility_days=0),
    )

    # When
    response = admin_client.get(f"/api/v1/audit/{audit_log.id}/")

    # Then
    assert response.status_code == 404
