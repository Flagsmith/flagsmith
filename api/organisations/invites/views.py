from typing import Any

import structlog
from django.conf import settings
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.mixins import (
    CreateModelMixin,
    DestroyModelMixin,
    ListModelMixin,
    RetrieveModelMixin,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.viewsets import GenericViewSet

from organisations.invites.exceptions import InviteExpiredError
from organisations.invites.models import Invite, InviteLink
from organisations.invites.serializers import (
    InviteLinkSerializer,
    InviteListSerializer,
)
from organisations.models import Organisation
from organisations.permissions.permissions import (
    NestedOrganisationEntityPermission,
)
from organisations.serializers import (
    InviteSerializer,
    OrganisationSerializerFull,
)
from organisations.subscriptions.exceptions import (
    SubscriptionDoesNotSupportSeatUpgrade,
    UpgradeSeatsPaymentFailure,
)
from users.exceptions import InvalidInviteError

logger = structlog.get_logger("invites")

SEAT_ERROR_REASONS = {
    SubscriptionDoesNotSupportSeatUpgrade: "seat_limit_reached",
    UpgradeSeatsPaymentFailure: "seat_payment_failed",
}


@api_view(["POST"])
def join_organisation_from_email(request, hash):  # type: ignore[no-untyped-def]
    invite = get_object_or_404(Invite, hash=hash)
    log = logger.bind(
        organisation__id=invite.organisation_id,
        invite__id=invite.id,
        invite__type="email",
        amplitude__user_id=str(request.user.uuid),
    )
    try:
        request.user.join_organisation_from_invite_email(invite)

    except InvalidInviteError as e:
        log.info("invite.accept_failed", reason="email_mismatch")
        error_data = {"detail": str(e)}
        return Response(data=error_data, status=status.HTTP_400_BAD_REQUEST)
    except (SubscriptionDoesNotSupportSeatUpgrade, UpgradeSeatsPaymentFailure) as e:
        log.info("invite.accept_failed", reason=SEAT_ERROR_REASONS[type(e)])
        raise

    log.info("invite.accepted", invite__role=str(invite.role))
    return Response(
        OrganisationSerializerFull(
            invite.organisation, context={"request": request}
        ).data,
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
def join_organisation_from_link(request, hash):  # type: ignore[no-untyped-def]
    if settings.DISABLE_INVITE_LINKS:
        raise PermissionDenied("Invite links are disabled.")

    invite = get_object_or_404(InviteLink, hash=hash)
    log = logger.bind(
        organisation__id=invite.organisation_id,
        invite__id=invite.id,
        invite__type="link",
        amplitude__user_id=str(request.user.uuid),
    )

    if invite.is_expired:
        log.info("invite.accept_failed", reason="expired")
        raise InviteExpiredError()

    try:
        request.user.join_organisation_from_invite_link(invite)
    except (SubscriptionDoesNotSupportSeatUpgrade, UpgradeSeatsPaymentFailure) as e:
        log.info("invite.accept_failed", reason=SEAT_ERROR_REASONS[type(e)])
        raise

    log.info("invite.accepted", invite__role=str(invite.role))
    return Response(
        OrganisationSerializerFull(
            invite.organisation, context={"request": request}
        ).data,
        status=status.HTTP_200_OK,
    )


class InviteLinkViewSet(
    ListModelMixin,
    CreateModelMixin,
    DestroyModelMixin,
    GenericViewSet,  # type: ignore[type-arg]
):
    permission_classes = [IsAuthenticated, NestedOrganisationEntityPermission]
    serializer_class = InviteLinkSerializer
    pagination_class = None

    def get_queryset(self):  # type: ignore[no-untyped-def]
        if getattr(self, "swagger_fake_view", False):
            return InviteLink.objects.none()

        organisation_pk = self.kwargs.get("organisation_pk")
        user = self.request.user
        organisation = Organisation.objects.get(id=organisation_pk)

        if (
            settings.ENABLE_CHARGEBEE
            and organisation.over_plan_seats_limit(additional_seats=1)
            and not organisation.is_auto_seat_upgrade_available()
        ):
            raise SubscriptionDoesNotSupportSeatUpgrade()

        return InviteLink.objects.filter(
            organisation__in=user.get_active_organisations()  # type: ignore[union-attr]
        ).filter(organisation__pk=organisation_pk)

    def perform_create(self, serializer):  # type: ignore[no-untyped-def]
        serializer.save(organisation_id=self.kwargs.get("organisation_pk"))


@extend_schema_view(
    list=extend_schema(
        tags=["mcp"],
        operation_id="list_organization_invites",
        description="Retrieves all pending invitations for the organisation.",
    ),
    create=extend_schema(
        tags=["mcp"],
        operation_id="create_organization_invite",
        description="Send an invitation to join the organisation with specified role and permissions.",
    ),
)
class InviteViewSet(
    ListModelMixin,
    CreateModelMixin,
    DestroyModelMixin,
    GenericViewSet,  # type: ignore[type-arg]
    RetrieveModelMixin,
):
    permission_classes = [IsAuthenticated, NestedOrganisationEntityPermission]
    throttle_scope = "invite"

    def get_serializer_class(self):  # type: ignore[no-untyped-def]
        return {
            "list": InviteListSerializer,
            "retrieve": InviteListSerializer,
            "create": InviteSerializer,
        }.get(self.action, InviteListSerializer)

    def get_queryset(self):  # type: ignore[no-untyped-def]
        if getattr(self, "swagger_fake_view", False):
            return Invite.objects.none()

        organisation_pk = self.kwargs.get("organisation_pk")
        user = self.request.user

        return Invite.objects.filter(  # type: ignore[misc]
            organisation__in=user.get_active_organisations()  # type: ignore[union-attr]
        ).filter(organisation__id=organisation_pk)

    def get_serializer_context(self) -> dict[str, Any]:
        context = super().get_serializer_context()
        if getattr(self.request, "swagger_fake_view", False):  # pragma: no cover
            return context

        context["organisation"] = int(self.kwargs["organisation_pk"])
        return context

    @action(detail=True, methods=["POST"], throttle_classes=[ScopedRateThrottle])
    def resend(self, request, organisation_pk, pk):  # type: ignore[no-untyped-def]
        invite = self.get_object()
        invite.send_invite_mail()
        return Response(status=status.HTTP_200_OK)

    def perform_create(self, serializer):  # type: ignore[no-untyped-def]
        organisation = Organisation.objects.get(id=self.kwargs.get("organisation_pk"))
        subscription_metadata = organisation.subscription.get_subscription_metadata()

        if (
            organisation.num_seats >= subscription_metadata.seats
            and not organisation.subscription.can_auto_upgrade_seats
        ):
            raise SubscriptionDoesNotSupportSeatUpgrade()

        serializer.save(
            organisation_id=self.kwargs.get("organisation_pk"),
            invited_by=self.request.user,
        )
