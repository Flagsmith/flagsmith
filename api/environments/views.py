import logging
from typing import Any, Generic, Type, TypeVar

import structlog
from common.environments.permissions import (
    TAG_SUPPORTED_PERMISSIONS,
    VIEW_ENVIRONMENT,
)
from django.db.models import Count, Q, QuerySet
from django.utils.decorators import method_decorator
from drf_spectacular.utils import OpenApiParameter, extend_schema
from flagsmith_schemas.api import V1EnvironmentDocumentResponse
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.serializers import BaseSerializer
from rest_framework.viewsets import GenericViewSet

from core.models import AbstractBaseExportableModel
from environments.permissions.permissions import (
    EnvironmentAdminPermission,
    EnvironmentPermissions,
    NestedEnvironmentPermissions,
)
from features.versioning.models import EnvironmentFeatureVersion
from features.versioning.tasks import (
    disable_v2_versioning,
    enable_v2_versioning,
)
from metrics.metrics_service import EnvironmentMetricsService
from metrics.serializers import EnvironmentMetricsSerializer
from permissions.permissions_calculator import get_environment_permission_data
from permissions.serializers import (
    PermissionModelSerializer,
    UserDetailedPermissionsSerializer,
    UserObjectPermissionsSerializer,
)
from projects.models import Project
from telemetry.mixins import LogCreateFailureMixin
from users.models import FFAdminUser
from webhooks.webhooks import WebhookType

from .identities.traits.models import Trait
from .identities.traits.serializers import (
    DeleteAllTraitKeysSerializer,
    TraitKeysSerializer,
)
from .models import Environment, EnvironmentAPIKey, Webhook
from .permissions.models import (
    EnvironmentPermissionModel,
    UserEnvironmentPermission,
)
from .serializers import (
    CloneEnvironmentSerializer,
    CreateEnvironmentSerializer,
    EnvironmentAPIKeySerializer,
    EnvironmentRetrieveSerializerWithMetadata,
    EnvironmentSerializerWithMetadata,
    UpdateEnvironmentSerializer,
    WebhookSerializer,
)

T = TypeVar("T", bound=AbstractBaseExportableModel)

logger = logging.getLogger(__name__)
environments_logger = structlog.get_logger("environments")


@method_decorator(
    name="list",
    decorator=extend_schema(
        tags=["mcp"],
        parameters=[
            OpenApiParameter(
                name="project",
                location=OpenApiParameter.QUERY,
                description="ID of the project to filter by.",
                required=False,
                type=int,
            )
        ],
        operation_id="list_environments",
        description="Lists all environments the user has access to",
    ),
)
class EnvironmentViewSet(LogCreateFailureMixin, viewsets.ModelViewSet):  # type: ignore[type-arg]
    resource_type = "environment"
    create_actions = ("create", "clone")
    lookup_field = "api_key"
    permission_classes = [EnvironmentPermissions]

    def get_serializer_class(self):  # type: ignore[no-untyped-def]
        if self.action == "trait_keys":
            return TraitKeysSerializer
        if self.action == "delete_traits":
            return DeleteAllTraitKeysSerializer
        if self.action == "clone":
            return CloneEnvironmentSerializer
        if self.action == "retrieve":
            return EnvironmentRetrieveSerializerWithMetadata
        elif self.action == "create":
            return CreateEnvironmentSerializer
        elif self.action in ("update", "partial_update"):
            return UpdateEnvironmentSerializer
        return EnvironmentSerializerWithMetadata

    def get_serializer_context(self):  # type: ignore[no-untyped-def]
        context = super(EnvironmentViewSet, self).get_serializer_context()
        if self.kwargs.get("api_key"):
            context["environment"] = self.get_object()
        return context

    def get_queryset(self):  # type: ignore[no-untyped-def]
        if getattr(self, "swagger_fake_view", False):
            return Environment.objects.none()

        if self.action == "list":
            project_id = self.request.query_params.get(
                "project"
            ) or self.request.data.get("project")

            try:
                project = Project.objects.get(id=project_id)
            except Project.DoesNotExist:
                raise ValidationError("Invalid or missing value for project parameter.")

            return self.request.user.get_permitted_environments(  # type: ignore[union-attr]
                "VIEW_ENVIRONMENT", project=project, prefetch_metadata=True
            )

        # Permission class handles validation of permissions for other actions
        queryset = Environment.objects.all()

        if self.action == "retrieve":
            # Since we don't have the environment at this stage, we would need to query the database
            # regardless, so it seems worthwhile to just query the database for the latest versions
            # and use their existence as a proxy to whether v2 feature versioning is enabled.
            latest_versions = EnvironmentFeatureVersion.objects.get_latest_versions_by_environment_api_key(
                environment_api_key=self.kwargs["api_key"]
            )
            if latest_versions:
                # if there are latest versions (and hence v2 feature versioning is enabled), then
                # we need to ensure that we're only counting the feature segments for those
                # latest versions against the limits.
                queryset = queryset.annotate(
                    total_segment_overrides=Count(
                        "feature_segments",
                        filter=Q(
                            feature_segments__environment_feature_version__in=latest_versions
                        ),
                    )
                )
            else:
                queryset = queryset.annotate(
                    total_segment_overrides=Count("feature_segments")
                )

        return queryset

    def perform_create(self, serializer):  # type: ignore[no-untyped-def]
        environment = serializer.save()
        if getattr(self.request.user, "is_master_api_key_user", False) is False:
            UserEnvironmentPermission.objects.create(  # type: ignore[misc]
                user=self.request.user, environment=environment, admin=True
            )
        self._log_created(environment, is_clone=False)

    def _log_created(self, environment: Environment, *, is_clone: bool) -> None:
        environments_logger.info(
            "environment.created",
            organisation__id=environment.project.organisation_id,
            project__id=environment.project_id,
            environment__id=environment.id,
            is_clone=is_clone,
        )

    @action(
        detail=False,
        url_path=r"get-by-uuid/(?P<uuid>[0-9a-f-]+)",
        methods=["get"],
    )
    def get_by_uuid(self, request, uuid):  # type: ignore[no-untyped-def]
        qs = self.get_queryset()  # type: ignore[no-untyped-call]
        environment = get_object_or_404(qs, uuid=uuid)
        if not request.user.has_environment_permission(VIEW_ENVIRONMENT, environment):
            raise PermissionDenied()

        serializer = self.get_serializer(environment)
        return Response(serializer.data)

    @action(detail=True, methods=["GET"], url_path="trait-keys")
    def trait_keys(self, request, *args, **kwargs):  # type: ignore[no-untyped-def]
        keys = [
            trait_key
            for trait_key in Trait.objects.filter(
                identity__environment=self.get_object()
            )
            .order_by()
            .values_list("trait_key", flat=True)
            .distinct()
        ]

        data = {"keys": keys}

        serializer = self.get_serializer(data=data)
        if serializer.is_valid():
            return Response(serializer.data, status=status.HTTP_200_OK)
        else:
            return Response(
                {"detail": "Couldn't get trait keys"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["POST"])
    def clone(self, request, *args, **kwargs):  # type: ignore[no-untyped-def]
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        clone = serializer.save(source_env=self.get_object())

        if getattr(request.user, "is_master_api_key_user", False) is False:
            UserEnvironmentPermission.objects.create(  # type: ignore[misc]
                user=self.request.user, environment=clone, admin=True
            )
        self._log_created(clone, is_clone=True)

        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["POST"], url_path="delete-traits")
    def delete_traits(self, request, *args, **kwargs):  # type: ignore[no-untyped-def]
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            serializer.delete()  # type: ignore[attr-defined]
            return Response(status=status.HTTP_200_OK)
        else:
            return Response(
                {"detail": "Couldn't delete trait keys."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    @extend_schema(responses={200: PermissionModelSerializer(many=True)})
    @action(detail=False, methods=["GET"])
    def permissions(self, *args, **kwargs):  # type: ignore[no-untyped-def]
        return Response(
            PermissionModelSerializer(
                instance=EnvironmentPermissionModel.objects.all(),
                many=True,
                context={"tag_supported_permissions": TAG_SUPPORTED_PERMISSIONS},
            ).data
        )

    @extend_schema(responses={200: UserObjectPermissionsSerializer})
    @action(
        detail=True,
        methods=["GET"],
        url_path="my-permissions",
        url_name="my-permissions",
    )
    def user_permissions(self, request, *args, **kwargs):  # type: ignore[no-untyped-def]
        if getattr(request.user, "is_master_api_key_user", False) is True:
            return Response(
                status=status.HTTP_400_BAD_REQUEST,
                data={
                    "detail": "This endpoint can only be used with a user and not Master API Key"
                },
            )

        environment = self.get_object()

        permission_data = get_environment_permission_data(
            environment=environment, user=request.user
        )
        serializer = UserObjectPermissionsSerializer(instance=permission_data)
        return Response(serializer.data)

    @extend_schema(responses={200: UserDetailedPermissionsSerializer})
    @action(
        detail=True,
        methods=["GET"],
        url_path=r"user-detailed-permissions/(?P<user_id>\d+)",
        url_name="user-detailed-permissions",
    )
    def detailed_permissions(
        self, request: Request, api_key: str, user_id: str
    ) -> Response:
        environment = self.get_object()
        user = request.user
        user_id_int = int(user_id)

        if request.user.id != user_id_int:
            if not request.user.is_environment_admin(environment):  # type: ignore[union-attr]
                # Only environment admin can get permissions of other users
                raise PermissionDenied()

            user = get_object_or_404(FFAdminUser, id=user_id_int)

        permission_data = get_environment_permission_data(environment, user)  # type: ignore[arg-type]
        serializer = UserDetailedPermissionsSerializer(
            permission_data.to_detailed_permissions_data()
        )
        return Response(serializer.data)

    @extend_schema(responses={200: V1EnvironmentDocumentResponse})
    @action(detail=True, methods=["GET"], url_path="document")
    def get_document(self, request, api_key: str):  # type: ignore[no-untyped-def]
        environment = (
            self.get_object()
        )  # use get_object to ensure permissions check is performed
        return Response(Environment.get_environment_document(environment.api_key))

    @extend_schema(request=None, responses={202: None})
    @action(detail=True, methods=["POST"], url_path="enable-v2-versioning")
    def enable_v2_versioning(self, request: Request, api_key: str) -> Response:
        environment = self.get_object()
        if environment.use_v2_feature_versioning is True:
            return Response(
                status=status.HTTP_400_BAD_REQUEST,
                data={"detail": "Environment already using v2 versioning."},
            )
        enable_v2_versioning.delay(kwargs={"environment_id": environment.id})
        return Response(status=status.HTTP_202_ACCEPTED)

    @extend_schema(request=None, responses={202: None})
    @action(detail=True, methods=["POST"], url_path="disable-v2-versioning")
    def disable_v2_versioning(self, request: Request, api_key: str) -> Response:
        environment = self.get_object()
        if environment.use_v2_feature_versioning is False:
            return Response(
                status=status.HTTP_400_BAD_REQUEST,
                data={"detail": "Environment is not using v2 versioning."},
            )
        disable_v2_versioning.delay(kwargs={"environment_id": environment.id})
        return Response(status=status.HTTP_202_ACCEPTED)


class NestedEnvironmentViewSet(Generic[T], viewsets.GenericViewSet[T]):
    model_class: Type[T]
    webhook_type = WebhookType.ENVIRONMENT

    def get_queryset(self) -> QuerySet[T]:
        return self.model_class.objects.filter(
            environment__api_key=self.kwargs.get("environment_api_key")
        )

    def perform_create(self, serializer: BaseSerializer[T]) -> None:
        serializer.save(environment=self._get_environment())

    def perform_update(self, serializer: BaseSerializer[T]) -> None:
        serializer.save(environment=self._get_environment())

    def _get_environment(self) -> Environment:
        environment: Environment = Environment.objects.get(
            api_key=self.kwargs.get("environment_api_key")
        )
        return environment


class WebhookViewSet(
    NestedEnvironmentViewSet[Webhook],
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
):
    """Manage webhooks for an environment."""

    serializer_class = WebhookSerializer
    pagination_class = None
    permission_classes = [IsAuthenticated, NestedEnvironmentPermissions]
    model_class: Type[Webhook] = Webhook
    webhook_type: WebhookType = WebhookType.ENVIRONMENT

    def get_serializer_context(self) -> dict[str, Any]:
        context = super().get_serializer_context()
        if not getattr(self, "swagger_fake_view", False):
            context["can_view_secrets"] = self.request.user.is_environment_admin(  # type: ignore[union-attr]
                self._get_environment()
            )
        return context


class EnvironmentAPIKeyViewSet(
    LogCreateFailureMixin,
    NestedEnvironmentViewSet[EnvironmentAPIKey],
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
):
    """Manage server-side SDK keys for an environment."""

    resource_type = "server_side_key"
    serializer_class = EnvironmentAPIKeySerializer
    pagination_class = None
    permission_classes = [IsAuthenticated, EnvironmentAdminPermission]
    model_class: Type[EnvironmentAPIKey] = EnvironmentAPIKey


class EnvironmentMetricsViewSet(GenericViewSet[Environment]):
    permission_classes = [IsAuthenticated, EnvironmentPermissions]
    lookup_field = "api_key"
    lookup_url_kwarg = "environment_api_key"
    serializer_class: type[BaseSerializer[Any]] = EnvironmentMetricsSerializer
    queryset = Environment.objects.all()

    @extend_schema(
        description="Get metrics for this environment.",
        responses={200: EnvironmentMetricsSerializer},
    )
    def list(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        environment: Environment = self.get_object()
        metrics_service = EnvironmentMetricsService(environment)
        metrics = metrics_service.get_metrics_payload()
        serializer = self.get_serializer({"metrics": metrics})
        return Response(serializer.data, status=status.HTTP_200_OK)
