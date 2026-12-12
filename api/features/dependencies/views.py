from django.conf import settings
from drf_spectacular.utils import PolymorphicProxySerializer, extend_schema
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.types import APIErrorDetail, AuthenticatedRequest
from environments.services import get_environment
from features.dependencies.exceptions import (
    ChangeRequestAlreadyCommittedError,
    ChangeRequestApprovedError,
    ChangeRequestDisabledError,
    ChangeRequestNotFoundError,
    DependencyConflictDetail,
    FeatureVersioningDisabledError,
)
from features.dependencies.permissions import (
    check_change_request_permissions,
    check_manage_permissions,
)
from features.dependencies.serializers import (
    ChangeRequestReferenceSerializer,
    DependencyChangesRefusedDetailSerializer,
    DependencyChangesSerializer,
)
from features.dependencies.services import (
    analyze_flag_dependency_impact,
    apply_flag_dependency_changes,
    create_flag_dependency,
    delete_flag_dependency,
    list_environment_dependency_graph,
    list_flag_dependencies,
    list_flag_dependents,
)
from features.dependencies.types import (
    DependencyEdge,
    DependencyImpactAnalysis,
    DependencyList,
    EnvironmentDependencyGraph,
)
from features.future.permissions import check_read_permissions
from features.models import Feature
from features.services import get_feature
from features.workflows.core.models import ChangeRequest


def _ensure_change_request_is_open(change_request: ChangeRequest) -> None:
    if change_request.has_approvals():
        raise ChangeRequestApprovedError()


def _get_change_request(
    request: AuthenticatedRequest, environment_api_key: str
) -> ChangeRequest | None:
    if not settings.WORKFLOWS_LOGIC_INSTALLED:
        return None
    if "change_request" not in request.query_params:
        return None
    serializer = ChangeRequestReferenceSerializer(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    environment = get_environment(environment_api_key)
    check_read_permissions(request.user, environment)
    if not environment.is_workflow_enabled:
        raise ChangeRequestDisabledError()
    if not environment.use_v2_feature_versioning:
        raise FeatureVersioningDisabledError()
    try:
        change_request: ChangeRequest = ChangeRequest.objects.get(
            environment=environment,
            id=serializer.validated_data["change_request"],
        )
    except ChangeRequest.DoesNotExist:
        raise ChangeRequestNotFoundError()
    if change_request.is_committed:
        raise ChangeRequestAlreadyCommittedError()
    return change_request


class FeaturePrerequisiteAPIView(APIView):
    """Manage a feature's dependency on another feature in an environment."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={
            201: DependencyEdge,
            400: PolymorphicProxySerializer(
                component_name="DependencyRefusedDetail",
                serializers=[APIErrorDetail, DependencyConflictDetail],  # type: ignore[list-item]
                resource_type_field_name=None,
            ),
            403: APIErrorDetail,
        },
        description="Make the feature depend on the prerequisite feature being enabled.",
    )
    def post(
        self,
        request: AuthenticatedRequest,
        environment_api_key: str,
        feature_id: int,
        prerequisite_feature_id: int,
    ) -> Response:
        environment = get_environment(environment_api_key)
        if change_request := _get_change_request(request, environment_api_key):
            check_change_request_permissions(request.user, environment)
            _ensure_change_request_is_open(change_request)
        else:
            check_manage_permissions(request.user, environment)
        feature = get_feature(environment, feature_id)
        prerequisite_feature = get_feature(environment, prerequisite_feature_id)
        return Response(
            create_flag_dependency(
                environment=environment,
                feature=feature,
                prerequisite_feature=prerequisite_feature,
                author=request.user,
                change_request=change_request,
            ),
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        responses={
            204: None,
            403: APIErrorDetail,
            404: APIErrorDetail,
        },
        description="Stop the feature depending on the prerequisite feature.",
    )
    def delete(
        self,
        request: AuthenticatedRequest,
        environment_api_key: str,
        feature_id: int,
        prerequisite_feature_id: int,
    ) -> Response:
        environment = get_environment(environment_api_key)
        if change_request := _get_change_request(request, environment_api_key):
            check_change_request_permissions(request.user, environment)
            _ensure_change_request_is_open(change_request)
        else:
            check_manage_permissions(request.user, environment)
        feature = get_feature(environment, feature_id)
        prerequisite_feature = get_feature(environment, prerequisite_feature_id)
        delete_flag_dependency(
            environment=environment,
            feature=feature,
            prerequisite_feature=prerequisite_feature,
            author=request.user,
            change_request=change_request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class FeatureDependenciesAPIView(APIView):
    """List the features a feature depends on in an environment."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: DependencyList, 404: APIErrorDetail},
        description="List the features the feature depends on in the environment.",
    )
    def get(
        self,
        request: AuthenticatedRequest,
        environment_api_key: str,
        feature_id: int,
    ) -> Response:
        environment = get_environment(environment_api_key)
        check_read_permissions(request.user, environment)
        feature = get_feature(environment, feature_id)
        return Response(
            list_flag_dependencies(
                environment=environment,
                feature=feature,
                change_request=_get_change_request(request, environment_api_key),
            )
        )


class FeatureDependentsAPIView(APIView):
    """List the features depending on a feature in an environment."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: DependencyList, 404: APIErrorDetail},
        description="List the features depending on the feature in the environment.",
    )
    def get(
        self,
        request: AuthenticatedRequest,
        environment_api_key: str,
        feature_id: int,
    ) -> Response:
        environment = get_environment(environment_api_key)
        check_read_permissions(request.user, environment)
        feature = get_feature(environment, feature_id)
        return Response(
            list_flag_dependents(
                environment=environment,
                feature=feature,
                change_request=_get_change_request(request, environment_api_key),
            )
        )


class EnvironmentFeatureDependencyGraphAPIView(APIView):
    """List all feature prerequisite edges in an environment."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: EnvironmentDependencyGraph, 404: APIErrorDetail},
        description="List every live feature prerequisite edge in the environment.",
    )
    def get(
        self,
        request: AuthenticatedRequest,
        environment_api_key: str,
    ) -> Response:
        environment = get_environment(environment_api_key)
        check_read_permissions(request.user, environment)
        return Response(
            list_environment_dependency_graph(
                environment=environment,
                change_request=_get_change_request(request, environment_api_key),
            )
        )


class EnvironmentFeatureDependencyChangesAPIView(APIView):
    """Apply several feature prerequisite changes in an environment at once."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=DependencyChangesSerializer,
        responses={
            200: EnvironmentDependencyGraph,
            400: PolymorphicProxySerializer(
                component_name="DependencyChangesRefusedDetail",
                serializers=[  # type: ignore[list-item]
                    APIErrorDetail,
                    DependencyConflictDetail,
                    DependencyChangesRefusedDetailSerializer,
                ],
                resource_type_field_name=None,
            ),
            403: APIErrorDetail,
            404: APIErrorDetail,
        },
        description=(
            "Remove, then add, feature prerequisites in the environment, all or"
            " none. A refusal names the change that caused it under `operation`."
        ),
    )
    def post(
        self,
        request: AuthenticatedRequest,
        environment_api_key: str,
    ) -> Response:
        environment = get_environment(environment_api_key)
        if change_request := _get_change_request(request, environment_api_key):
            check_change_request_permissions(request.user, environment)
            _ensure_change_request_is_open(change_request)
        else:
            check_manage_permissions(request.user, environment)
        serializer = DependencyChangesSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        changes = serializer.validated_data
        feature_ids = {
            feature_id
            for change in [*changes["remove"], *changes["add"]]
            for feature_id in (change["feature_id"], change["prerequisite_feature_id"])
        }
        features = {
            feature_id: get_feature(environment, feature_id)
            for feature_id in sorted(feature_ids)
        }

        def to_pairs(key: str) -> list[tuple[Feature, Feature]]:
            return [
                (
                    features[change["feature_id"]],
                    features[change["prerequisite_feature_id"]],
                )
                for change in changes[key]
            ]

        return Response(
            apply_flag_dependency_changes(
                environment=environment,
                removals=to_pairs("remove"),
                additions=to_pairs("add"),
                author=request.user,
                change_request=change_request,
            )
        )


class FeatureDependencyImpactAPIView(APIView):
    """Read-only structural dependency impact for a feature in an environment."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        responses={200: DependencyImpactAnalysis, 404: APIErrorDetail},
        description=(
            "Analyse which other flags are structurally linked through "
            "prerequisites when considering changing this feature."
        ),
    )
    def get(
        self,
        request: AuthenticatedRequest,
        environment_api_key: str,
        feature_id: int,
    ) -> Response:
        environment = get_environment(environment_api_key)
        check_read_permissions(request.user, environment)
        feature = get_feature(environment, feature_id)
        return Response(
            analyze_flag_dependency_impact(
                environment=environment,
                feature=feature,
                change_request=_get_change_request(request, environment_api_key),
            )
        )
