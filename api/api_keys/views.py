import structlog
from rest_framework import viewsets
from rest_framework.authentication import BaseAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from organisations.permissions.permissions import (
    NestedIsOrganisationAdminPermission,
)
from telemetry.mixins import LogCreateFailureMixin
from trust_relationships.authentication import (
    TrustRelationshipTokenAuthentication,
)

from .authentication import MasterAPIKeyAuthentication
from .models import MasterAPIKey
from .serializers import MasterAPIKeySerializer

logger = structlog.get_logger("api_keys")


class ExcludeMasterAPIKeyAuthenticationMixin(APIView):
    # Machine credentials must not be able to manage machine credentials.
    def get_authenticators(self) -> list[BaseAuthentication]:
        return [
            authenticator
            for authenticator in super().get_authenticators()
            if not isinstance(
                authenticator,
                (MasterAPIKeyAuthentication, TrustRelationshipTokenAuthentication),
            )
        ]


class MasterAPIKeyViewSet(
    LogCreateFailureMixin,
    ExcludeMasterAPIKeyAuthenticationMixin,
    viewsets.ModelViewSet,  # type: ignore[type-arg]
):
    resource_type = "master_api_key"
    lookup_field = "prefix"
    serializer_class = MasterAPIKeySerializer

    permission_classes = [IsAuthenticated, NestedIsOrganisationAdminPermission]

    def get_queryset(self):  # type: ignore[no-untyped-def]
        return MasterAPIKey.objects.filter(
            organisation_id=self.kwargs.get("organisation_pk"),
            revoked=False,
            trust_relationship__isnull=True,
        )

    def perform_create(self, serializer):  # type: ignore[no-untyped-def]
        master_api_key = serializer.save(
            organisation_id=self.kwargs.get("organisation_pk"),
            created_by=self.request.user,
        )
        logger.info(
            "master_api_key.created",
            organisation__id=master_api_key.organisation.id,
            is_admin=master_api_key.is_admin,
            has_expiry=master_api_key.expiry_date is not None,
        )
