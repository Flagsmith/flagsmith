from typing import Any

import structlog
from common.environments.permissions import (
    VIEW_ENVIRONMENT,
)
from common.projects.permissions import VIEW_PROJECT
from django.db.models import QuerySet
from django.shortcuts import get_object_or_404
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.request import Request
from rest_framework.serializers import BaseSerializer

from environments.models import Environment
from environments.permissions.permissions import NestedEnvironmentPermissions
from organisations.permissions.permissions import (
    NestedOrganisationEntityPermission,
)
from projects.models import Project
from projects.permissions import NestedProjectPermissions
from telemetry.mixins import LogCreateFailureMixin

logger = structlog.get_logger("integrations")


class EnvironmentIntegrationCommonViewSet(LogCreateFailureMixin, viewsets.ModelViewSet):  # type: ignore[type-arg]
    resource_type = "integration"
    serializer_class = None
    pagination_class = None  # set here to ensure documentation is correct
    model_class = None

    def initial(self, request: Request, *args, **kwargs) -> None:  # type: ignore[no-untyped-def]
        super().initial(request, *args, **kwargs)
        request.environment = get_object_or_404(  # type: ignore[attr-defined]
            Environment,
            api_key=self.kwargs["environment_api_key"],
        )

    def get_queryset(self) -> QuerySet:  # type: ignore[type-arg]
        if getattr(self, "swagger_fake_view", False):
            return self.model_class.objects.none()  # type: ignore[no-any-return,attr-defined]

        return self.model_class.objects.filter(environment=self.request.environment)  # type: ignore[attr-defined,no-any-return]  # noqa: E501

    def get_permissions(self) -> list[BasePermission]:
        return [
            IsAuthenticated(),
            NestedEnvironmentPermissions(
                action_permission_map={"retrieve": VIEW_ENVIRONMENT},
            ),
        ]

    def get_serializer_context(self) -> dict[str, Any]:
        context = super().get_serializer_context()
        if not getattr(self, "swagger_fake_view", False):
            context["can_view_secrets"] = self.request.user.is_environment_admin(  # type: ignore[union-attr]
                self.request.environment
            )
        return context

    def perform_create(self, serializer: BaseSerializer) -> None:  # type: ignore[type-arg]
        if self.get_queryset().exists():
            raise ValidationError(
                "This integration already exists for this environment.",
                code="integration_exists",
            )
        environment = self.request.environment
        integration = serializer.save(environment=environment)
        logger.info(
            "integration.created",
            organisation__id=environment.project.organisation_id,
            project__id=environment.project_id,
            environment__id=environment.id,
            integration__type=integration._meta.app_label,
        )

    def perform_update(self, serializer: BaseSerializer) -> None:  # type: ignore[type-arg]
        serializer.save(environment=self.request.environment)


class ProjectIntegrationBaseViewSet(LogCreateFailureMixin, viewsets.ModelViewSet):  # type: ignore[type-arg]
    resource_type = "integration"
    serializer_class = None
    pagination_class = None
    model_class = None

    def get_queryset(self) -> QuerySet:  # type: ignore[type-arg]
        if getattr(self, "swagger_fake_view", False):
            return self.model_class.objects.none()  # type: ignore[no-any-return,attr-defined]

        return self.model_class.objects.filter(project_id=self.kwargs["project_pk"])  # type: ignore[attr-defined,no-any-return]  # noqa: E501

    def get_permissions(self) -> list[BasePermission]:
        return [
            NestedProjectPermissions(
                action_permission_map={"retrieve": VIEW_PROJECT},
            ),
        ]

    def get_serializer_context(self) -> dict[str, Any]:
        context = super().get_serializer_context()
        if not getattr(self, "swagger_fake_view", False):
            context["can_view_secrets"] = self.request.user.is_project_admin(  # type: ignore[union-attr]
                Project.objects.get(pk=self.kwargs["project_pk"])
            )
        return context

    def perform_create(self, serializer: BaseSerializer) -> None:  # type: ignore[type-arg]
        if self.get_queryset().exists():
            raise ValidationError(
                "This integration already exists for this project.",
                code="integration_exists",
            )
        integration = serializer.save(project_id=self.kwargs["project_pk"])
        logger.info(
            "integration.created",
            organisation__id=integration.project.organisation_id,
            project__id=integration.project.id,
            integration__type=integration._meta.app_label,
        )

    def perform_update(self, serializer: BaseSerializer) -> None:  # type: ignore[type-arg]
        serializer.save(project_id=self.kwargs["project_pk"])


class OrganisationIntegrationBaseViewSet(LogCreateFailureMixin, viewsets.ModelViewSet):  # type: ignore[type-arg]
    resource_type = "integration"
    serializer_class = None
    pagination_class = None
    model_class = None

    permission_classes = [IsAuthenticated, NestedOrganisationEntityPermission]

    def get_serializer_context(self) -> dict[str, Any]:
        context = super().get_serializer_context()
        context["can_view_secrets"] = True
        return context

    def get_queryset(self) -> QuerySet:  # type: ignore[type-arg]
        if getattr(self, "swagger_fake_view", False):
            return self.model_class.objects.none()  # type: ignore[no-any-return,attr-defined]

        return self.model_class.objects.filter(  # type: ignore[attr-defined,no-any-return]
            organisation_id=self.kwargs["organisation_pk"]
        )

    def perform_create(self, serializer: BaseSerializer) -> None:  # type: ignore[type-arg]
        if self.get_queryset().exists():
            raise ValidationError(
                "This integration already exists for this organisation.",
                code="integration_exists",
            )
        integration = serializer.save(organisation_id=self.kwargs["organisation_pk"])
        logger.info(
            "integration.created",
            organisation__id=integration.organisation.id,
            integration__type=integration._meta.app_label,
        )

    def perform_update(self, serializer: BaseSerializer) -> None:  # type: ignore[type-arg]
        serializer.save(organisation_id=self.kwargs["organisation_pk"])
