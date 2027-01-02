import json
from copy import deepcopy
from datetime import timedelta

import freezegun
import pytest
from django.contrib.sites.models import Site
from django.db.models import Q
from django.utils import timezone
from flag_engine.segments.constants import EQUAL, PERCENTAGE_SPLIT
from freezegun.api import FrozenDateTimeFactory
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from audit.constants import (
    CHANGE_REQUEST_APPROVED_MESSAGE,
    CHANGE_REQUEST_COMMITTED_MESSAGE,
    CHANGE_REQUEST_CREATED_MESSAGE,
    ENVIRONMENT_FEATURE_VERSION_PUBLISHED_MESSAGE,
    FEATURE_STATE_UPDATED_BY_CHANGE_REQUEST_MESSAGE,
)
from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from cohorts.models import Cohort
from core.helpers import get_current_site_url
from environments.identities.models import Identity
from environments.models import Environment
from features.dependencies.exceptions import (
    FeatureHasDependentsError,
    PrerequisiteFeatureNotFoundError,
)
from features.dependencies.models import SegmentFlagReference
from features.dependencies.services import (
    index_segment_flag_references,
    list_flag_dependencies,
    validate_feature_is_not_prerequisite,
)
from features.models import Feature, FeatureSegment, FeatureState
from features.versioning.models import (
    EnvironmentFeatureVersion,
    VersionChangeSet,
)
from features.versioning.tasks import enable_v2_versioning, publish_version_change_set
from features.versioning.versioning_service import get_environment_flags_list
from features.workflows.core.exceptions import (
    CannotApproveOwnChangeRequest,
    CannotModifyManagedSegmentError,
    ChangeRequestDeletionError,
    ChangeRequestNotApprovedError,
)
from features.workflows.core.models import (
    ChangeRequest,
    ChangeRequestApproval,
    ChangeRequestGroupAssignment,
)
from organisations.models import Organisation
from projects.models import Project
from segments.models import Condition, Segment, SegmentRule
from segments.serializers import SegmentSerializer

# TODO: Delete alias as per https://github.com/Flagsmith/flagsmith/issues/7818
from segments.types import SegmentRule as SegmentRuleType
from tests.types import VariantAssignmentFixture
from users.models import FFAdminUser

now = timezone.now()


def test_change_request_approve__required_approver__creates_approval_and_sends_emails(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, mocker
):
    # Given
    mocked_send_mail = mocker.patch("features.workflows.core.models.send_mail")

    user = FFAdminUser.objects.create(email="approver@example.com")
    approval = ChangeRequestApproval.objects.create(
        user=user, change_request=change_request_no_required_approvals
    )
    now = timezone.now()
    mocker.patch("features.workflows.core.models.timezone.now", return_value=now)

    # When
    change_request_no_required_approvals.approve(user=user)

    # Then
    assert change_request_no_required_approvals.approvals.count() == 1
    approval.refresh_from_db()
    assert approval.approved_at == now
    assert approval.user == user

    # 2 emails are sent:
    assert mocked_send_mail.call_count == 2
    assignee_email_call_args, author_email_call_args = mocked_send_mail.call_args_list

    #  1 to the assignee that they are required to approve the CR (done when the ChangeRequestApproval
    #  model object is created above)
    assert assignee_email_call_args.kwargs["recipient_list"] == [user.email]
    assert author_email_call_args.kwargs["fail_silently"] is True

    #  1 to the author that it has been approved
    assert author_email_call_args.kwargs["recipient_list"] == [
        change_request_no_required_approvals.user.email
    ]
    assert author_email_call_args.kwargs["fail_silently"] is True


def test_change_request_approve__new_approver_no_existing_approvals__creates_approval(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, mocker
):
    # Given
    user = FFAdminUser.objects.create(email="approver@example.com")
    now = timezone.now()
    mocker.patch("features.workflows.core.models.timezone.now", return_value=now)

    # When
    change_request_no_required_approvals.approve(user=user)

    # Then
    approval = change_request_no_required_approvals.approvals.first()
    assert approval.approved_at == now
    assert approval.user == user


def test_change_request_approve__new_approver_with_existing_approvals__creates_additional_approval(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, mocker
):
    # Given
    user_1 = FFAdminUser.objects.create(email="user_1@example.com")
    user_2 = FFAdminUser.objects.create(email="user_2@example.com")
    approval = ChangeRequestApproval.objects.create(
        user=user_1, change_request=change_request_no_required_approvals
    )
    now = timezone.now()
    mocker.patch("features.workflows.core.models.timezone.now", return_value=now)

    # When
    change_request_no_required_approvals.approve(user=user_2)

    # Then
    assert change_request_no_required_approvals.approvals.count() == 2

    approval.refresh_from_db()
    assert approval.approved_at is None

    assert change_request_no_required_approvals.approvals.filter(
        user=user_2, approved_at__isnull=False
    ).exists()


def test_change_request_is_approved__minimum_approvals_is_none__returns_true(  # type: ignore[no-untyped-def]  # noqa: E501
    change_request_no_required_approvals, mocker, environment
):
    # Given
    change_request_no_required_approvals.environment.minimum_change_request_approvals = None
    change_request_no_required_approvals.save()

    # When
    result = change_request_no_required_approvals.is_approved()

    # Then
    assert result is True


def test_change_request_has_approvals__approved_approval__returns_true(
    change_request_no_required_approvals: ChangeRequest,
) -> None:
    # Given
    approver = FFAdminUser.objects.create(email="approver@example.com")
    ChangeRequestApproval.objects.create(
        user=approver,
        change_request=change_request_no_required_approvals,
        approved_at=timezone.now(),
    )

    # When
    result = change_request_no_required_approvals.has_approvals()

    # Then
    assert result is True


def test_change_request_has_approvals__pending_approval_only__returns_false(
    change_request_no_required_approvals: ChangeRequest,
) -> None:
    # Given
    assignee = FFAdminUser.objects.create(email="assignee@example.com")
    ChangeRequestApproval.objects.create(
        user=assignee,
        change_request=change_request_no_required_approvals,
        approved_at=None,
    )

    # When
    result = change_request_no_required_approvals.has_approvals()

    # Then
    assert result is False


def test_change_request_commit__not_approved__raises_exception(  # type: ignore[no-untyped-def]
    change_request_1_required_approvals,
):
    # Given
    user_2 = FFAdminUser.objects.create(email="user_2@example.com")

    # When / Then
    with pytest.raises(ChangeRequestNotApprovedError):
        change_request_1_required_approvals.commit(committed_by=user_2)


def test_change_request_commit__not_scheduled__sets_committed_at_and_version(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, mocker
):
    # Given
    user = FFAdminUser.objects.create(email="approver@example.com")

    now = timezone.now()
    mocker.patch("features.workflows.core.models.timezone.now", return_value=now)

    # When
    change_request_no_required_approvals.commit(committed_by=user)

    # Then
    assert change_request_no_required_approvals.committed_at == now
    assert change_request_no_required_approvals.committed_by == user

    assert change_request_no_required_approvals.feature_states.first().version == 2
    assert change_request_no_required_approvals.feature_states.first().live_from == now


@pytest.mark.parametrize(
    "live_from_offset, is_scheduled",
    [(timedelta(), False), (timedelta(days=1), True)],
)
def test_change_request_commit__valid_request__emits_structlog_event(
    change_request_no_required_approvals: ChangeRequest,
    log: StructuredLogCapture,
    live_from_offset: timedelta,
    is_scheduled: bool,
) -> None:
    # Given
    change_request_no_required_approvals.feature_states.update(
        live_from=timezone.now() + live_from_offset
    )
    user = FFAdminUser.objects.create(email="committer@example.com")

    # When
    change_request_no_required_approvals.commit(committed_by=user)

    # Then
    environment = change_request_no_required_approvals.environment
    assert environment is not None
    assert {
        "event": "change_request.committed",
        "level": "info",
        "organisation__id": environment.project.organisation_id,
        "environment__id": environment.id,
        "feature_states__count": change_request_no_required_approvals.feature_states.count(),
        "is_scheduled": is_scheduled,
    } in log.events


def test_change_request_create__valid_environment__creates_audit_log(  # type: ignore[no-untyped-def]
    environment, admin_user
):
    # Given / When
    change_request = ChangeRequest.objects.create(
        environment=environment, title="Change Request", user=admin_user
    )
    # Then
    log = CHANGE_REQUEST_CREATED_MESSAGE % change_request.title
    assert (
        AuditLog.objects.filter(
            related_object_id=change_request.id,
            author=admin_user,
            log=log,
        ).count()
        == 1
    )


def test_change_request_approval__approved__creates_audit_log(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, django_user_model, mocker
):
    # Given
    user = django_user_model.objects.create(email="approver@example.com")

    # When
    ChangeRequestApproval.objects.create(
        change_request=change_request_no_required_approvals,
        user=user,
        approved_at=timezone.now(),
    )

    # Then
    log = CHANGE_REQUEST_APPROVED_MESSAGE % change_request_no_required_approvals.title
    assert (
        AuditLog.objects.filter(
            related_object_id=change_request_no_required_approvals.id,
            author=user,
            log=log,
        ).count()
        == 1
    )


def test_change_request_commit__valid_request__creates_audit_log(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, mocker, django_assert_num_queries
):
    # Given
    user = FFAdminUser.objects.create(email="approver@example.com")

    # When
    change_request_no_required_approvals.commit(committed_by=user)

    # Then
    log = CHANGE_REQUEST_COMMITTED_MESSAGE % change_request_no_required_approvals.title
    assert (
        AuditLog.objects.filter(
            related_object_id=change_request_no_required_approvals.id,
            author=user,
            log=log,
        ).count()
        == 1
    )


def test_change_request_commit__scheduled_for_future__preserves_live_from(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals,
    mocker,
):
    # Given
    now = timezone.now()
    tomorrow = now + timedelta(days=1)
    change_request_no_required_approvals.feature_states.update(live_from=tomorrow)

    user = FFAdminUser.objects.create(email="approver@example.com")

    mocker.patch("features.workflows.core.models.timezone.now", return_value=now)

    # When
    change_request_no_required_approvals.commit(committed_by=user)

    # Then
    assert change_request_no_required_approvals.committed_at == now
    assert change_request_no_required_approvals.committed_by == user

    assert change_request_no_required_approvals.feature_states.first().version == 2
    assert (
        change_request_no_required_approvals.feature_states.first().live_from
        == tomorrow
    )


def test_change_request_is_approved__no_approvals_with_required_approval__returns_false(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, environment_with_1_required_cr_approval
):
    # Given / When
    result = change_request_no_required_approvals.is_approved()

    # Then
    assert result is False


def test_change_request_is_approved__unapproved_approvals__returns_false(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals,
    environment_with_1_required_cr_approval,
    django_user_model,
    organisation,
):
    # Given
    user = django_user_model.objects.create(email="user@example.com")
    ChangeRequestApproval.objects.create(
        change_request=change_request_no_required_approvals, user=user
    )

    # When
    result = change_request_no_required_approvals.is_approved()

    # Then
    assert result is False


def test_change_request_is_approved__enough_approved_approvals__returns_true(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals,
    environment_with_1_required_cr_approval,
    django_user_model,
    organisation,
):
    # Given
    user = django_user_model.objects.create(email="user@example.com")
    change_request_no_required_approvals.approve(user)

    # When
    result = change_request_no_required_approvals.is_approved()

    # Then
    assert result is True


def test_change_request_approve__own_change_request__raises_exception(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals,
):
    # Given / When
    # Then
    with pytest.raises(CannotApproveOwnChangeRequest):
        change_request_no_required_approvals.approve(
            change_request_no_required_approvals.user
        )


def test_change_request_approval_create__assigned_to_user__sends_notification_email(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals,
    django_user_model,
    mocker,
    settings,
    mock_render_to_string,
    mock_plaintext_content,
    mock_html_content,
):
    # Given
    mock_send_mail = mocker.patch("features.workflows.core.models.send_mail")
    mocker.patch(
        "features.workflows.core.models.render_to_string", mock_render_to_string
    )

    user = django_user_model.objects.create(email="approver@example.com")

    # When
    ChangeRequestApproval.objects.create(
        change_request=change_request_no_required_approvals, user=user
    )

    # Then
    assert mock_send_mail.call_count == 1
    call_kwargs = mock_send_mail.call_args[1]
    assert call_kwargs["subject"] == change_request_no_required_approvals.email_subject
    assert call_kwargs["message"] == mock_plaintext_content
    assert call_kwargs["html_message"] == mock_html_content
    assert call_kwargs["from_email"] == settings.DEFAULT_FROM_EMAIL
    assert call_kwargs["recipient_list"] == [user.email]


def test_change_request_approval_create__already_approved__does_not_notify_approver(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, django_user_model, mocker
):
    # Given
    mock_send_mail = mocker.patch("features.workflows.core.models.send_mail")

    user = django_user_model.objects.create(email="approver@example.com")

    # When
    ChangeRequestApproval.objects.create(
        change_request=change_request_no_required_approvals,
        user=user,
        approved_at=timezone.now(),
    )

    # Then
    # An email is sent to the author but not to the user that approved the request
    assert mock_send_mail.call_count == 1
    assert mock_send_mail.call_args[1]["recipient_list"] == [
        change_request_no_required_approvals.user.email
    ]


def test_change_request_approval_create__approved__notifies_author(  # type: ignore[no-untyped-def]
    mocker,
    change_request_no_required_approvals,
    django_user_model,
    settings,
    mock_render_to_string,
    mock_html_content,
    mock_plaintext_content,
):
    # Given
    mock_send_mail = mocker.patch("features.workflows.core.models.send_mail")
    mocker.patch(
        "features.workflows.core.models.render_to_string", mock_render_to_string
    )

    user = django_user_model.objects.create(email="approver@example.com")

    # When
    ChangeRequestApproval.objects.create(
        change_request=change_request_no_required_approvals,
        user=user,
        approved_at=timezone.now(),
    )

    # Then
    assert mock_send_mail.call_count == 1
    call_kwargs = mock_send_mail.call_args[1]
    assert call_kwargs["subject"] == change_request_no_required_approvals.email_subject
    assert call_kwargs["message"] == mock_plaintext_content
    assert call_kwargs["html_message"] == mock_html_content
    assert call_kwargs["from_email"] == settings.DEFAULT_FROM_EMAIL
    assert call_kwargs["recipient_list"] == [
        change_request_no_required_approvals.user.email
    ]


def test_change_request_approval_save__existing_approval_approved__notifies_author(  # type: ignore[no-untyped-def]
    mocker,
    django_user_model,
    change_request_no_required_approvals,
    settings,
    mock_render_to_string,
    mock_html_content,
    mock_plaintext_content,
):
    # Given
    mock_send_mail = mocker.patch("features.workflows.core.models.send_mail")
    mocker.patch(
        "features.workflows.core.models.render_to_string", mock_render_to_string
    )

    user = django_user_model.objects.create(email="approver@example.com")

    change_request_approval = ChangeRequestApproval.objects.create(
        change_request=change_request_no_required_approvals, user=user
    )

    # When
    change_request_approval.approved_at = timezone.now()
    change_request_approval.save()

    # Then
    # 2 emails are sent
    assert mock_send_mail.call_count == 2
    call_args_list = mock_send_mail.call_args_list

    # The first one should be to the user that was assigned to approve it
    assert call_args_list[0][1]["recipient_list"] == [user.email]

    # The second one should be to the change request author
    call_kwargs = call_args_list[1][1]
    assert call_kwargs["subject"] == change_request_no_required_approvals.email_subject
    assert call_kwargs["message"] == mock_plaintext_content
    assert call_kwargs["html_message"] == mock_html_content
    assert call_kwargs["from_email"] == settings.DEFAULT_FROM_EMAIL
    assert call_kwargs["recipient_list"] == [
        change_request_no_required_approvals.user.email
    ]


def test_change_request_url__environment_change_request__returns_correct_url(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals, settings
):
    # Given
    site = Site.objects.filter(id=settings.SITE_ID).first()
    environment_key = change_request_no_required_approvals.environment.api_key
    project_id = change_request_no_required_approvals.environment.project.id

    # When
    url = change_request_no_required_approvals.url

    # Then
    assert url == "https://%s/project/%s/environment/%s/change-requests/%s" % (
        site.domain,  # type: ignore[union-attr]
        project_id,
        environment_key,
        change_request_no_required_approvals.id,
    )


def test_change_request_email_subject__valid_change_request__returns_formatted_subject(  # type: ignore[no-untyped-def]
    change_request_no_required_approvals,
):
    # Given / When
    subject = change_request_no_required_approvals.email_subject

    # Then
    assert subject == "Flagsmith Change Request: %s (#%s)" % (
        change_request_no_required_approvals.title,
        change_request_no_required_approvals.id,
    )


def test_change_request_commit__after_live_from__creates_audit_log_for_feature_states(  # type: ignore[no-untyped-def]
    settings, change_request_no_required_approvals, mocker, admin_user
):
    # Given
    mock_create_feature_state_went_live_audit_log = mocker.patch(
        "features.workflows.core.models.create_feature_state_went_live_audit_log"
    )

    assert change_request_no_required_approvals.feature_states.exists()

    # When
    change_request_no_required_approvals.commit(committed_by=admin_user)

    # Then
    mock_create_feature_state_went_live_audit_log.delay.assert_not_called()
    for feature_state in change_request_no_required_approvals.feature_states.all():
        log = FEATURE_STATE_UPDATED_BY_CHANGE_REQUEST_MESSAGE % (
            feature_state.feature.name,
            feature_state.change_request.title,
        )
        assert (
            AuditLog.objects.filter(
                related_object_id=feature_state.id,
                related_object_type=RelatedObjectType.FEATURE_STATE.name,
                log=log,
            ).count()
            == 1
        )


def test_change_request_commit__before_live_from__schedules_audit_log_task(  # type: ignore[no-untyped-def]
    settings, change_request_no_required_approvals, mocker, admin_user
):
    # Given
    mock_create_feature_state_went_live_audit_log = mocker.patch(
        "features.workflows.core.models.create_feature_state_went_live_audit_log"
    )

    now = timezone.now()
    tomorrow = now + timedelta(days=1)
    change_request_no_required_approvals.feature_states.all().update(live_from=tomorrow)

    # When
    change_request_no_required_approvals.commit(committed_by=admin_user)

    # Then
    mock_create_feature_state_went_live_audit_log.delay.assert_called_once_with(
        delay_until=tomorrow,
        args=(change_request_no_required_approvals.feature_states.all().first().id,),
    )


@pytest.mark.freeze_time()
def test_change_request_commit__scheduled_out_of_order__returns_latest_feature_state(  # type: ignore[no-untyped-def]
    environment, feature, admin_user, freezer
):
    # Given
    now = timezone.now()
    one_hour_from_now = now + timedelta(hours=1)
    two_hours_from_now = now + timedelta(hours=2)
    three_hours_from_now = now + timedelta(hours=3)

    scheduled_cr_1 = ChangeRequest.objects.create(
        title="scheduled_cr_1", environment=environment, user=admin_user
    )
    FeatureState.objects.create(
        environment=environment,
        feature=feature,
        live_from=one_hour_from_now,
        version=None,
        change_request=scheduled_cr_1,
    )

    scheduled_cr_2 = ChangeRequest.objects.create(
        title="scheduled_cr_2", environment=environment, user=admin_user
    )
    cr_2_fs = FeatureState.objects.create(
        environment=environment,
        feature=feature,
        live_from=two_hours_from_now,
        version=None,
        change_request=scheduled_cr_2,
    )

    # When
    # we commit the change requests in the 'wrong' order
    scheduled_cr_2.commit(admin_user)
    scheduled_cr_1.commit(admin_user)

    # and move time on to after the feature states from both CRs should have gone live
    freezer.move_to(three_hours_from_now)

    # Then
    # the feature state in the latest scheduled cr should be the one that is returned
    feature_states = get_environment_flags_list(environment=environment)
    assert len(feature_states) == 1
    assert feature_states[0] == cr_2_fs


def test_change_request_group_assignment_save__valid_group__sends_notification_to_group(  # type: ignore[no-untyped-def]
    change_request, user_permission_group, settings, mocker
):
    # Given
    change_request_group_assignment = ChangeRequestGroupAssignment(
        change_request=change_request, group=user_permission_group
    )

    workflows_logic_tasks_module_mock = mocker.MagicMock()

    mocked_importlib = mocker.patch("features.workflows.core.models.importlib")
    mocked_importlib.import_module.return_value = workflows_logic_tasks_module_mock

    settings.WORKFLOWS_LOGIC_INSTALLED = True

    # When
    change_request_group_assignment.save()

    # Then
    workflows_logic_tasks_module_mock.notify_group_of_change_request_assignment.delay.assert_called_once_with(
        kwargs={
            "change_request_group_assignment_id": change_request_group_assignment.id
        }
    )


@pytest.mark.freeze_time(now)
def test_change_request_commit__v2_versioning__publishes_environment_feature_versions(  # type: ignore[no-untyped-def]
    environment: Environment,
    feature: Feature,
    admin_user: FFAdminUser,
    mocker: MockerFixture,
):
    # Given
    environment.use_v2_feature_versioning = True
    environment.save()

    feature_state = environment.feature_states.first()

    change_request = ChangeRequest.objects.create(
        title="Test CR", environment=environment, user=admin_user
    )

    environment_feature_version = EnvironmentFeatureVersion.objects.create(
        environment=environment, feature=feature
    )
    environment_feature_version.feature_states.add(
        feature_state.clone(env=environment, as_draft=True)
    )

    change_request.environment_feature_versions.add(environment_feature_version)

    mock_rebuild_environment_document_task = mocker.patch(
        "core.workflows_services.rebuild_environment_document"
    )
    mock_trigger_update_version_webhooks = mocker.patch(
        "core.workflows_services.trigger_update_version_webhooks"
    )

    # When
    change_request.commit(admin_user)

    # Then
    environment_feature_version.refresh_from_db()
    assert environment_feature_version.published
    assert environment_feature_version.published_by == admin_user
    assert environment_feature_version.live_from == now

    mock_rebuild_environment_document_task.delay.assert_called_once_with(
        kwargs={"environment_id": environment.id},
        delay_until=environment_feature_version.live_from,
    )
    mock_trigger_update_version_webhooks.delay.assert_called_once_with(
        kwargs={
            "environment_feature_version_uuid": str(environment_feature_version.uuid)
        },
        delay_until=environment_feature_version.live_from,
    )


def test_change_request_delete__committed__raises_deletion_error(
    change_request: ChangeRequest, admin_user: FFAdminUser
) -> None:
    # Given
    change_request.commit(admin_user)
    change_request.save()

    # When / Then
    with pytest.raises(ChangeRequestDeletionError):
        change_request.delete()


def test_change_request_delete__committed_scheduled_for_future__deletes_successfully(
    change_request: ChangeRequest,
    admin_user: FFAdminUser,
    feature: Feature,
    environment: Environment,
) -> None:
    # Given
    FeatureState.objects.create(
        feature=feature,
        environment=environment,
        change_request=change_request,
        live_from=timezone.now() + timedelta(days=1),
        version=None,
    )

    change_request.commit(admin_user)
    change_request.save()

    # When
    change_request.delete()

    # Then
    assert not ChangeRequest.objects.filter(id=change_request.id).exists()


def test_change_request_delete__scheduled_with_environment_feature_versions__deletes_successfully(
    change_request: ChangeRequest,
    admin_user: FFAdminUser,
    feature: Feature,
    environment: Environment,
) -> None:
    # Given
    environment_feature_version = EnvironmentFeatureVersion.objects.create(
        feature=feature,
        environment=environment,
        live_from=timezone.now() + timedelta(days=1),
        change_request=change_request,
    )
    FeatureState.objects.create(
        feature=feature,
        environment=environment,
        environment_feature_version=environment_feature_version,
        version=None,
    )

    change_request.commit(admin_user)
    change_request.save()

    # When
    change_request.delete()

    # Then
    assert not ChangeRequest.objects.filter(id=change_request.id).exists()


def test_change_request_commit__with_environment_feature_versions__creates_publish_audit_log(
    feature: Feature, environment_v2_versioning: Environment, admin_user: FFAdminUser
) -> None:
    # Given
    change_request = ChangeRequest.objects.create(
        title="Test CR",
        environment=environment_v2_versioning,
        user=admin_user,
    )

    environment_feature_version = EnvironmentFeatureVersion.objects.create(
        environment=environment_v2_versioning,
        feature=feature,
        change_request=change_request,
    )

    # When
    change_request.commit(admin_user)

    # Then
    assert AuditLog.objects.filter(
        related_object_uuid=environment_feature_version.uuid,
        related_object_type=RelatedObjectType.EF_VERSION.name,
        log=ENVIRONMENT_FEATURE_VERSION_PUBLISHED_MESSAGE % feature.name,
    ).exists()


def test_change_request_live_from__with_change_set__sets_live_from_to_commit_time(
    feature: Feature,
    environment_v2_versioning: Environment,
    admin_user: FFAdminUser,
) -> None:
    # Given
    change_request = ChangeRequest.objects.create(
        title="Test CR",
        environment=environment_v2_versioning,
        user=admin_user,
    )
    VersionChangeSet.objects.create(
        change_request=change_request,
        feature=feature,
        feature_states_to_update=json.dumps(
            [
                {
                    "feature_segment": None,
                    "enabled": True,
                    "feature_state_value": {
                        "type": "unicode",
                        "string_value": "updated",
                    },
                }
            ]
        ),
    )

    # When
    now = timezone.now()
    with freezegun.freeze_time(now):
        change_request.commit(admin_user)

    # Then
    assert change_request.live_from == now


def test_change_request_commit__with_draft_segment__publishes_draft(
    segment: Segment,
    segment_rules: list[SegmentRuleType],
    change_request: ChangeRequest,
    admin_user: FFAdminUser,
    log: StructuredLogCapture,
) -> None:
    # Given
    draft_rules = deepcopy(segment_rules)
    draft_rules[0]["conditions"][0]["value"] = "blue"
    draft_segment = Segment.objects.create(
        name="new-name",
        description="new-description",
        change_request=change_request,
        project=segment.project,
        version_of=segment,
        rules_data=draft_rules,
    )

    # When
    change_request.commit(admin_user)

    # Then
    segment.refresh_from_db()
    assert segment.version == 2
    assert segment.name == "new-name"
    assert segment.description == "new-description"
    assert segment.rules_data == draft_rules
    revision = segment.versioned_segments.exclude(
        id__in=[segment.id, draft_segment.id]
    ).get()
    assert revision.version == 1
    assert revision.rules_data == segment_rules
    assert log.has(
        "segment-revision-created", segment_id=segment.id, revision_id=revision.id
    )


# TODO: Delete as per https://github.com/Flagsmith/flagsmith/issues/7818
def test_change_request_commit__with_draft_segment__publishes_segment_rules_x_replaced_above(
    segment: Segment,
    change_request: ChangeRequest,
    admin_user: FFAdminUser,
) -> None:
    # Given
    original_version: int = segment.version  # type: ignore[assignment]
    draft_segment = Segment.objects.create(
        name="new-name",
        description="new-description",
        change_request=change_request,
        project=segment.project,
        version_of=segment,
    )
    new_rule1 = SegmentRule.objects.create(
        segment=draft_segment,
        type=SegmentRule.ALL_RULE,
    )
    Condition.objects.create(
        rule=new_rule1,
        property="property1a",
        operator=EQUAL,
        value="value1a",
    )
    Condition.objects.create(
        rule=new_rule1,
        property="property1b",
        operator=EQUAL,
        value="value1b",
    )
    new_rule2 = SegmentRule.objects.create(
        segment=draft_segment,
        type=SegmentRule.ANY_RULE,
    )
    Condition.objects.create(
        rule=new_rule2,
        property="property2a",
        operator=EQUAL,
        value="value2a",
    )
    new_rule3 = SegmentRule.objects.create(
        rule=new_rule2,
        type=SegmentRule.ALL_RULE,
    )
    Condition.objects.create(
        rule=new_rule3,
        property="property3a",
        operator=EQUAL,
        value="value3a",
    )

    # When
    change_request.commit(admin_user)

    # Then
    segment.refresh_from_db()
    assert segment.version == original_version + 1
    assert list(
        SegmentRule.objects.filter(segment=segment)
        .values("rule", "type")
        .order_by("type")
    ) == [
        {"rule": None, "type": SegmentRule.ALL_RULE},
        {"rule": None, "type": SegmentRule.ANY_RULE},
    ]
    assert list(
        Condition.objects.filter(rule__segment=segment)
        .values("property", "operator", "value")
        .order_by("property")
    ) == [
        {"property": "property1a", "operator": EQUAL, "value": "value1a"},
        {"property": "property1b", "operator": EQUAL, "value": "value1b"},
        {"property": "property2a", "operator": EQUAL, "value": "value2a"},
    ]
    assert list(
        SegmentRule.objects.filter(rule__segment=segment).values("rule__type", "type")
    ) == [
        {"rule__type": SegmentRule.ANY_RULE, "type": SegmentRule.ALL_RULE},
    ]
    assert list(
        Condition.objects.filter(rule__rule__segment=segment).values(
            "property", "operator", "value"
        )
    ) == [
        {"property": "property3a", "operator": EQUAL, "value": "value3a"},
    ]


def test_change_request_commit__draft_targets_cohort_managed_segment__raises(
    segment: Segment,
    environment: Environment,
    change_request: ChangeRequest,
    admin_user: FFAdminUser,
) -> None:
    # Given
    Cohort.objects.create(environment=environment, segment=segment)
    Segment.objects.create(
        name="new-name",
        change_request=change_request,
        project=segment.project,
        version_of=segment,
    )

    # When / Then
    with pytest.raises(CannotModifyManagedSegmentError):
        change_request.commit(admin_user)
    segment.refresh_from_db()
    assert segment.name != "new-name"
    change_request.refresh_from_db()
    assert change_request.committed_at is None


def test_change_request_commit__multiple_scheduled_with_ignore_conflicts__applies_in_order(
    feature: Feature,
    environment_v2_versioning: Environment,
    admin_user: FFAdminUser,
    project: Project,
    freezer: FrozenDateTimeFactory,
    mocker: MockerFixture,
) -> None:
    """
    This test is for the specific use case where we want to schedule a slow
    roll-out for a feature.
    """
    # Given
    # We are going to simulate the task processor ourselves, so let's mock it so we can assert
    # the required calls later.
    mock_publish_version_change_set = mocker.patch(
        "features.versioning.tasks.publish_version_change_set"
    )

    # First, let's create the 2 percentage split segments that we want to use for the roll-out
    def _create_segment(percentage_value: int) -> Segment:
        segment = Segment.objects.create(
            name=f"percentage_split_segment_{percentage_value}", project=project
        )
        parent_rule = SegmentRule.objects.create(
            segment=segment, type=SegmentRule.ALL_RULE
        )
        child_rule = SegmentRule.objects.create(
            rule=parent_rule, type=SegmentRule.ANY_RULE
        )
        Condition.objects.create(
            rule=child_rule, property=PERCENTAGE_SPLIT, value=str(percentage_value)
        )
        return segment  # type: ignore[no-any-return]

    ten_percent_segment = _create_segment(10)
    twenty_percent_segment = _create_segment(20)

    now = timezone.now()
    ten_minutes_from_now = now + timedelta(minutes=10)
    twenty_minutes_from_now = now + timedelta(minutes=20)

    # Now, let's create our change requests to create the 2 overrides in the future
    change_requests = []
    for segment_to_add, live_from, segments_to_delete in [
        (ten_percent_segment, ten_minutes_from_now, []),
        (twenty_percent_segment, twenty_minutes_from_now, [ten_percent_segment]),
    ]:
        change_request = ChangeRequest.objects.create(
            title="Scheduled CR1",
            environment=environment_v2_versioning,
            user=admin_user,
            ignore_conflicts=True,
        )
        version_change_set = VersionChangeSet.objects.create(
            change_request=change_request,
            feature=feature,
            feature_states_to_create=json.dumps(
                [
                    {
                        "feature_segment": {
                            "segment": segment_to_add.id,
                        },
                        "enabled": True,
                        "feature_state_value": {"type": "unicode", "string_value": ""},
                    }
                ]
            ),
            segment_ids_to_delete_overrides=json.dumps(
                [s.id for s in segments_to_delete]
            ),
            live_from=live_from,
        )
        change_requests.append(change_request)
        change_request.commit(committed_by=admin_user)
        mock_publish_version_change_set.delay.assert_called_once_with(
            kwargs={
                "version_change_set_id": version_change_set.id,
                "user_id": admin_user.id,
                "is_scheduled": True,
            },
            delay_until=live_from,
        )
        mock_publish_version_change_set.reset_mock()

    mock_publish_version_change_set.stop()

    # When
    # Now, let's move time forward and publish the first change request (note: this is
    # simulating the task processor picking up the task that we mock asserted earlier)
    freezer.move_to(ten_minutes_from_now)
    publish_version_change_set(
        version_change_set_id=change_requests[0].change_sets.first().id,
        user_id=admin_user.id,
        is_scheduled=True,
    )

    after_cr_1_flags = get_environment_flags_list(
        environment=environment_v2_versioning,
        additional_filters=Q(feature_segment__isnull=False),
    )
    assert len(after_cr_1_flags) == 1
    assert after_cr_1_flags[0].feature_segment.segment == ten_percent_segment  # type: ignore[union-attr]

    # Then
    # Now, let's move time forward again and publish the second change request
    freezer.move_to(twenty_minutes_from_now)
    publish_version_change_set(
        version_change_set_id=change_requests[1].change_sets.first().id,
        user_id=admin_user.id,
        is_scheduled=True,
    )

    after_cr_1_flags = get_environment_flags_list(
        environment=environment_v2_versioning,
        additional_filters=Q(feature_segment__isnull=False),
    )
    assert len(after_cr_1_flags) == 1
    assert after_cr_1_flags[0].feature_segment.segment == twenty_percent_segment  # type: ignore[union-attr]


def test_change_request_is_approved__project_with_no_minimum_approvals__returns_true(
    project_change_request: ChangeRequest,
) -> None:
    # Given - The project change request fixture
    assert project_change_request.environment is None
    assert project_change_request.project.minimum_change_request_approvals is None

    # When
    is_approved = project_change_request.is_approved()

    # Then
    assert is_approved is True


def test_change_request_url__project_change_request__returns_project_url(
    project_change_request: ChangeRequest,
) -> None:
    # Given
    assert project_change_request.environment is None

    # When
    url = project_change_request.url

    # Then
    project_id = project_change_request.project_id
    expected_url = get_current_site_url()
    expected_url += f"/project/{project_id}/change-requests/{project_change_request.id}"
    assert url == expected_url


def test_organisation_delete__with_committed_change_request__soft_deletes_successfully(
    organisation: Organisation,
    feature: Feature,
    change_request_no_required_approvals: ChangeRequest,
    admin_user: FFAdminUser,
) -> None:
    """
    Specific test to cover https://github.com/Flagsmith/flagsmith/issues/5097
    """
    # Given
    change_request_no_required_approvals.commit(admin_user)

    # When
    organisation.delete()

    # Then
    assert organisation.deleted_at is not None


def test_project_delete__v2_versioning_with_change_requests__does_not_trigger_audit_log(
    project: Project,
    environment: Environment,
    feature: Feature,
    admin_user: FFAdminUser,
    mocker: MockerFixture,
) -> None:
    # Given
    pre_existing_cr = ChangeRequest.objects.create(
        environment=environment,
        title="immediate",
        user=admin_user,
    )
    FeatureState.objects.create(
        environment=environment,
        feature=feature,
        change_request=pre_existing_cr,
        version=None,
    )
    pre_existing_cr.commit(admin_user)

    scheduled_cr = ChangeRequest.objects.create(
        environment=environment,
        title="scheduled",
        user=admin_user,
    )
    FeatureState.objects.create(
        environment=environment,
        feature=feature,
        change_request=scheduled_cr,
        live_from=timezone.now() + timedelta(days=2),
        version=None,
    )
    scheduled_cr.commit(admin_user)

    enable_v2_versioning(environment_id=environment.id)

    mock_went_live_task = mocker.patch(
        "features.workflows.core.models.create_feature_state_went_live_audit_log"
    )
    mock_updated_task = mocker.patch(
        "features.workflows.core.models.create_feature_state_updated_by_change_request_audit_log"
    )

    # When
    project.delete()

    # Then
    assert project.deleted_at is not None
    mock_went_live_task.delay.assert_not_called()
    mock_updated_task.delay.assert_not_called()


def test_change_request_commit__v1_multivariate_feature__keeps_variant_bucketing_stable(
    environment: Environment,
    multivariate_feature: Feature,
    admin_user: FFAdminUser,
    variant_assignment: VariantAssignmentFixture,
) -> None:
    # Given the current live environment-default feature state of a multivariate
    # feature, and the variant each of a range of identities is bucketed into
    # The fixture derives an option's value from its percentage, so two of them
    # share a value. Key them so a variant identifies which option won.
    for index, option in enumerate(multivariate_feature.multivariate_options.all()):
        option.key = f"variant-{index}"
        option.save()
    live_feature_state = FeatureState.objects.get(
        environment=environment,
        feature=multivariate_feature,
        identity=None,
        feature_segment=None,
    )
    identities = [
        Identity.objects.create(identifier=f"identity-{i}", environment=environment)
        for i in range(50)
    ]
    original_assignment = variant_assignment(identities, multivariate_feature.name)

    # and a change request carrying a draft feature state for the same feature,
    # as created by the API when a change request is raised under v1 versioning
    change_request = ChangeRequest.objects.create(
        title="Test CR", environment=environment, user=admin_user
    )
    draft_feature_state = FeatureState.objects.create(
        feature=multivariate_feature,
        environment=environment,
        change_request=change_request,
        version=None,
    )

    # When the change request is committed
    change_request.commit(committed_by=admin_user)

    # Then the draft feature state is now the live one, carrying the superseded
    # feature state's id as its bucketing salt
    new_live_feature_state = next(
        fs
        for fs in get_environment_flags_list(
            environment, feature_name=multivariate_feature.name
        )
        if fs.feature_segment_id is None and fs.identity_id is None
    )
    assert new_live_feature_state.id == draft_feature_state.id
    assert new_live_feature_state.mv_hashing_salt == live_feature_state.id

    # and every identity stays in the same variant as before the commit
    assert variant_assignment(identities, multivariate_feature.name) == (
        original_assignment
    )


def test_change_request_commit__v1_segment_override_draft__inherits_mv_hashing_salt(
    environment: Environment,
    multivariate_feature: Feature,
    segment: Segment,
    admin_user: FFAdminUser,
) -> None:
    # Given a live segment override for a multivariate feature
    feature_segment = FeatureSegment.objects.create(
        feature=multivariate_feature, segment=segment, environment=environment
    )
    live_override = FeatureState.objects.create(
        feature=multivariate_feature,
        environment=environment,
        feature_segment=feature_segment,
    )

    # and a change request carrying a draft feature state recreating the override
    change_request = ChangeRequest.objects.create(
        title="Test CR", environment=environment, user=admin_user
    )
    draft_feature_state = FeatureState.objects.create(
        feature=multivariate_feature,
        environment=environment,
        feature_segment=feature_segment,
        change_request=change_request,
        version=None,
    )

    # When the change request is committed
    change_request.commit(committed_by=admin_user)

    # Then the draft carries the superseded override's id as its bucketing salt
    draft_feature_state.refresh_from_db()
    assert draft_feature_state.mv_hashing_salt == live_override.id


def _flag_rules(feature_name: str) -> list[SegmentRuleType]:
    return [
        {
            "type": "ALL",
            "conditions": [
                {
                    "property": f"$.flags['{feature_name}'].enabled",
                    "operator": "EQUAL",
                    "value": "true",
                    "description": None,
                }
            ],
            "rules": [],
        }
    ]


def test_change_request_commit__draft_segment_changes_flag__reindexes_live_segment(
    project: Project,
    environment: Environment,
    segment: Segment,
    change_request: ChangeRequest,
    admin_user: FFAdminUser,
) -> None:
    # Given
    payments = Feature.objects.create(name="payments", project=project)
    billing = Feature.objects.create(name="billing", project=project)
    checkout = Feature.objects.create(name="checkout", project=project)
    segment.rules_data = _flag_rules("payments")
    segment.save()
    index_segment_flag_references(segment)
    feature_segment = FeatureSegment.objects.create(
        feature=checkout, segment=segment, environment=environment
    )
    FeatureState.objects.create(
        feature=checkout, environment=environment, feature_segment=feature_segment
    )
    draft_segment = Segment.objects.create(
        name=segment.name,
        change_request=change_request,
        project=project,
        version_of=segment,
        rules_data=_flag_rules("billing"),
    )

    # When
    change_request.commit(admin_user)

    # Then
    assert list(
        SegmentFlagReference.objects.filter(segment=segment).values_list(
            "prerequisite_feature_id", flat=True
        )
    ) == [billing.id]
    assert not SegmentFlagReference.objects.filter(segment=draft_segment).exists()
    dependencies = list_flag_dependencies(environment=environment, feature=checkout)
    assert [result["prerequisite"]["name"] for result in dependencies["results"]] == [
        "billing"
    ]
    validate_feature_is_not_prerequisite(payments)
    with pytest.raises(FeatureHasDependentsError):
        validate_feature_is_not_prerequisite(billing)


def test_segment_serializer__draft_segment_with_flag_condition__does_not_index_references(
    project: Project,
    change_request: ChangeRequest,
    mocker: MockerFixture,
) -> None:
    # Given
    Feature.objects.create(name="payments", project=project)
    serializer = SegmentSerializer(
        data={
            "name": "draft",
            "project": project.id,
            "rules": _flag_rules("payments"),
        },
        context={"view": mocker.Mock(kwargs={"project_pk": project.id})},
    )
    serializer.is_valid(raise_exception=True)

    # When
    draft_segment = serializer.save(change_request=change_request)  # type: ignore[no-untyped-call]

    # Then
    assert not SegmentFlagReference.objects.filter(segment=draft_segment).exists()


def test_segment_serializer__draft_segment_with_unknown_flag__raises(
    project: Project,
    change_request: ChangeRequest,
    mocker: MockerFixture,
) -> None:
    # Given
    serializer = SegmentSerializer(
        data={
            "name": "draft",
            "project": project.id,
            "rules": _flag_rules("missing"),
        },
        context={"view": mocker.Mock(kwargs={"project_pk": project.id})},
    )
    serializer.is_valid(raise_exception=True)

    # When / Then
    with pytest.raises(PrerequisiteFeatureNotFoundError):
        serializer.save(change_request=change_request)  # type: ignore[no-untyped-call]


def test_segment_serializer__update_draft_segment_with_flag_condition__does_not_index_references(
    project: Project,
    segment: Segment,
    change_request: ChangeRequest,
    mocker: MockerFixture,
) -> None:
    # Given
    Feature.objects.create(name="payments", project=project)
    draft_segment = Segment.objects.create(
        name="draft",
        change_request=change_request,
        project=project,
        version_of=segment,
        rules_data=[],
    )
    serializer = SegmentSerializer(
        draft_segment,
        data={
            "name": "draft",
            "project": project.id,
            "rules": _flag_rules("payments"),
        },
        context={"view": mocker.Mock(kwargs={"project_pk": project.id})},
    )
    serializer.is_valid(raise_exception=True)

    # When
    serializer.save()  # type: ignore[no-untyped-call]

    # Then
    assert not SegmentFlagReference.objects.filter(segment=draft_segment).exists()


def test_segment_serializer__update_draft_segment_with_legacy_references__removes_them(
    project: Project,
    segment: Segment,
    change_request: ChangeRequest,
    mocker: MockerFixture,
) -> None:
    # Given
    payments = Feature.objects.create(name="payments", project=project)
    Feature.objects.create(name="billing", project=project)
    draft_segment = Segment.objects.create(
        name="draft",
        change_request=change_request,
        project=project,
        version_of=segment,
        rules_data=_flag_rules("payments"),
    )
    SegmentFlagReference.objects.create(
        segment=draft_segment,
        prerequisite_feature=payments,
        condition_json_path="$[0].conditions[0]",
    )
    serializer = SegmentSerializer(
        draft_segment,
        data={
            "name": "draft",
            "project": project.id,
            "rules": _flag_rules("billing"),
        },
        context={"view": mocker.Mock(kwargs={"project_pk": project.id})},
    )
    serializer.is_valid(raise_exception=True)

    # When
    serializer.save()  # type: ignore[no-untyped-call]

    # Then
    assert not SegmentFlagReference.objects.filter(segment=draft_segment).exists()
    validate_feature_is_not_prerequisite(payments)
