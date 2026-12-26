from abc import abstractmethod
from datetime import timedelta
from typing import Any

import structlog
from django.db.models import Q, QuerySet
from django.utils import timezone
from django.utils.decorators import method_decorator
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiParameter,
    extend_schema,
    extend_schema_view,
)
from rest_framework import mixins, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from app.pagination import CustomPagination
from audit.models import AuditLog
from audit.permissions import (
    OrganisationAuditLogPermissions,
    ProjectAuditLogPermissions,
)
from audit.serializers import (
    AuditLogListSerializer,
    AuditLogRetrieveSerializer,
    AuditLogsQueryParamSerializer,
)
from core.exceptions import StatementTimeoutError
from organisations.models import Organisation, OrganisationRole
from util.db import with_statement_timeout

logger = structlog.get_logger("audit")

SEARCH_STATEMENT_TIMEOUT_MS = 3000


@method_decorator(
    name="list",
    decorator=extend_schema(parameters=[AuditLogsQueryParamSerializer]),
)
class _BaseAuditLogViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,  # type: ignore[type-arg]
):
    pagination_class = CustomPagination

    def list(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        if not request.GET.get("search"):
            return super().list(request, *args, **kwargs)

        # Text search scans every audit log row in scope, so a few searches
        # on a large audit log can use all the database CPU.
        try:
            with with_statement_timeout(
                SEARCH_STATEMENT_TIMEOUT_MS, using=AuditLog.objects.db
            ):
                return super().list(request, *args, **kwargs)
        except StatementTimeoutError:
            logger.warning(
                "search.timed_out",
                organisation__id=self.kwargs.get("organisation_pk")
                or request.GET.get("organisation"),
                project__id=self.kwargs.get("project_pk") or request.GET.get("project"),
            )
            raise

    def get_queryset(self) -> QuerySet[AuditLog]:
        if getattr(self, "swagger_fake_view", False):
            return AuditLog.objects.none()  # type: ignore[no-any-return]

        q = self._get_base_filters()

        serializer = AuditLogsQueryParamSerializer(data=self.request.GET)
        serializer.is_valid(raise_exception=True)

        if (is_org_level := serializer.data.get("is_organisation_level")) is not None:
            q = q & Q(organisation__isnull=not is_org_level)
        if organisation_id := serializer.data.get("organisation"):
            directly_related = Q(organisation__id=organisation_id)
            indirectly_related = Q(project__organisation__id=organisation_id)
            q = q & (directly_related | indirectly_related)
        if project_id := serializer.data.get("project"):
            q = q & Q(project__id=project_id)
        if environment_ids := serializer.data.get("environments"):
            q = q & Q(environment__id__in=environment_ids)
        if (is_system_event := serializer.data.get("is_system_event")) is not None:
            q = q & Q(is_system_event=is_system_event)

        search = serializer.data.get("search")
        if search:
            q = q & Q(log__icontains=search)

        queryset = AuditLog.objects.filter(q).select_related(
            "organisation", "project", "environment", "author"
        )

        return self._apply_visibility_limits(queryset)

    def get_serializer_class(self):  # type: ignore[no-untyped-def]
        return {"retrieve": AuditLogRetrieveSerializer}.get(
            self.action, AuditLogListSerializer
        )

    def _get_base_filters(self) -> Q:  # pragma: no cover
        return Q()

    def _apply_visibility_limits(
        self, queryset: QuerySet[AuditLog]
    ) -> QuerySet[AuditLog]:
        organisation = self._get_organisation()
        if not organisation:
            return AuditLog.objects.none()  # type: ignore[no-any-return]

        subscription_metadata = organisation.subscription.get_subscription_metadata()
        if (
            subscription_metadata
            and (limit := subscription_metadata.audit_log_visibility_days) is not None
        ):
            if limit == 0 and self.action == "list":
                raise PermissionDenied(
                    "Audit log visibility is disabled by your plan (0 days)."
                )

            queryset = queryset.filter(
                created_date__gte=timezone.now() - timedelta(days=limit)
            )

        return queryset

    @abstractmethod
    def _get_organisation(self) -> Organisation | None:
        raise NotImplementedError("Must implement _get_organisation()")


class AllAuditLogViewSet(_BaseAuditLogViewSet):
    def _get_base_filters(self) -> Q:
        directly_related = Q(
            organisation__userorganisation__user=self.request.user,
            organisation__userorganisation__role=OrganisationRole.ADMIN,
            organisation__userorganisation__is_active=True,
        )
        indirectly_related = Q(
            project__organisation__userorganisation__user=self.request.user,
            project__organisation__userorganisation__role=OrganisationRole.ADMIN,
            project__organisation__userorganisation__is_active=True,
        )
        return directly_related | indirectly_related

    def _get_organisation(self) -> Organisation | None:
        """
        This is a bit of a hack but since this endpoint is no longer used (by the UI
        at least) we just return the first organisation the user has (most users only
        have a single organisation anyway).

        Since this function is only used here for limiting access (by number of days)
        to the audit log, the blast radius here is pretty small.

        Since we're applying the base filters to the query set
        """
        return (
            self.request.user.get_admin_organisations()  # type: ignore[union-attr]
            .select_related("subscription", "subscription_information_cache")
            .first()
        )


@extend_schema(
    parameters=[
        OpenApiParameter("organisation_pk", OpenApiTypes.INT, OpenApiParameter.PATH),
    ],
)
@extend_schema_view(
    list=extend_schema(
        tags=["mcp", "Audit"],
        operation_id="list_organization_audit_logs",
        description=(
            "Retrieves audit log entries for the organisation and its projects, "
            "newest first. Requires organisation admin."
        ),
    ),
    retrieve=extend_schema(
        tags=["mcp", "Audit"],
        operation_id="get_organization_audit_log",
        description=(
            "Retrieves an organisation audit log entry, including the fields "
            "that changed and their old and new values."
        ),
    ),
)
class OrganisationAuditLogViewSet(_BaseAuditLogViewSet):
    permission_classes = [IsAuthenticated, OrganisationAuditLogPermissions]

    def _get_base_filters(self) -> Q:
        organisation_id = self.kwargs["organisation_pk"]
        directly_related = Q(organisation__id=organisation_id)
        indirectly_related = Q(project__organisation__id=organisation_id)
        return directly_related | indirectly_related

    def _get_organisation(self) -> Organisation | None:
        return (  # type: ignore[no-any-return]
            Organisation.objects.select_related(
                "subscription", "subscription_information_cache"
            )
            .filter(pk=self.kwargs["organisation_pk"])
            .first()
        )


@extend_schema(
    parameters=[
        OpenApiParameter("project_pk", OpenApiTypes.INT, OpenApiParameter.PATH),
    ],
)
@extend_schema_view(
    list=extend_schema(
        tags=["mcp", "Audit"],
        operation_id="list_project_audit_logs",
        description=(
            "Retrieves audit log entries for the project, newest first. "
            "Requires the View audit log project permission."
        ),
    ),
    retrieve=extend_schema(
        tags=["mcp", "Audit"],
        operation_id="get_project_audit_log",
        description=(
            "Retrieves a project audit log entry, including the fields that "
            "changed and their old and new values."
        ),
    ),
)
class ProjectAuditLogViewSet(_BaseAuditLogViewSet):
    permission_classes = [IsAuthenticated, ProjectAuditLogPermissions]

    def _get_base_filters(self) -> Q:
        return Q(project__id=self.kwargs["project_pk"])

    def _get_organisation(self) -> Organisation | None:
        return (  # type: ignore[no-any-return]
            Organisation.objects.select_related(
                "subscription", "subscription_information_cache"
            )
            .filter(projects__pk=self.kwargs["project_pk"])
            .first()
        )
