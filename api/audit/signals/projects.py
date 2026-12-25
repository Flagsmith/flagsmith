from typing import Any

from django.dispatch import receiver

from audit.constants import PROJECT_CREATED_MESSAGE, PROJECT_DELETED_MESSAGE
from audit.models import AuditLog
from audit.related_object_type import RelatedObjectType
from core.dataclasses import AuthorData
from projects.models import Project
from projects.signals import project_created, project_deleted


@receiver(project_created)
def create_project_created_audit_log(
    sender: type[Project],
    project: Project,
    author: AuthorData,
    **kwargs: Any,
) -> None:
    AuditLog.objects.create(
        organisation=project.organisation,
        project=project,
        author=author.user,
        master_api_key=author.api_key,
        log=PROJECT_CREATED_MESSAGE % project.name,
        related_object_id=project.id,
        related_object_type=RelatedObjectType.PROJECT.name,
        skip_signals_and_hooks="send_environments_to_dynamodb",
    )


@receiver(project_deleted)
def create_project_deleted_audit_log(
    sender: type[Project],
    project: Project,
    author: AuthorData,
    **kwargs: Any,
) -> None:
    AuditLog.objects.create(
        organisation=project.organisation,
        project=project,
        author=author.user,
        master_api_key=author.api_key,
        log=PROJECT_DELETED_MESSAGE % project.name,
        related_object_id=project.id,
        related_object_type=RelatedObjectType.PROJECT.name,
        skip_signals_and_hooks="send_environments_to_dynamodb",
    )
