import logging
import typing

import structlog
from django.conf import settings
from django.db.models import QuerySet
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from organisations.chargebee import (  # type: ignore[attr-defined]
    get_hosted_page_url_for_subscription_upgrade,
    get_subscription_data_from_hosted_page,
)
from organisations.invites.models import Invite
from organisations.services import (
    get_api_limit_enforcement,
    is_overage_billing_eligible,
)
from users.models import FFAdminUser, UserPermissionGroup

from .models import (
    Organisation,
    OrganisationRole,
    OrganisationWebhook,
    Subscription,
    UserOrganisation,
)
from .subscriptions.constants import CHARGEBEE

logger = logging.getLogger(__name__)
billing_logger = structlog.get_logger("billing")


class CurrentBillingPeriodSerializer(serializers.Serializer):  # type: ignore[type-arg]
    starts_at = serializers.DateTimeField(read_only=True)
    ends_at = serializers.DateTimeField(read_only=True)


class SubscriptionSerializer(serializers.ModelSerializer):  # type: ignore[type-arg]
    has_active_billing_periods = serializers.SerializerMethodField()
    current_billing_period = serializers.SerializerMethodField()

    class Meta:
        model = Subscription
        exclude = ("organisation",)

    @extend_schema_field({"type": "boolean"})
    def get_has_active_billing_periods(self, obj):  # type: ignore[no-untyped-def]
        return obj.has_active_billing_periods

    @extend_schema_field(CurrentBillingPeriodSerializer(allow_null=True))
    def get_current_billing_period(
        self, obj: Subscription
    ) -> dict[str, typing.Any] | None:
        if (period := obj.get_current_billing_period()) is None:
            return None
        return CurrentBillingPeriodSerializer(
            {"starts_at": period.start, "ends_at": period.end}
        ).data


class OrganisationSerializerFull(serializers.ModelSerializer):  # type: ignore[type-arg]
    subscription = SubscriptionSerializer(required=False)
    role = serializers.SerializerMethodField()
    api_limit_restriction_enabled = serializers.SerializerMethodField()
    api_limit_grace_period_used = serializers.SerializerMethodField()
    api_limit_access_blocked = serializers.SerializerMethodField()
    overage_billing_eligible = serializers.SerializerMethodField()

    class Meta:
        model = Organisation
        fields = (
            "id",
            "uuid",
            "name",
            "created_date",
            "webhook_notification_email",
            "num_seats",
            "subscription",
            "role",
            "persist_trait_data",
            "block_access_to_admin",
            "stop_serving_flags",
            "api_limit_restriction_enabled",
            "api_limit_grace_period_used",
            "api_limit_access_blocked",
            "overage_billing_eligible",
            "restrict_project_create_to_admin",
            "force_2fa",
            "targeting_key",
        )
        read_only_fields = (
            "id",
            "created_date",
            "num_seats",
            "role",
            "persist_trait_data",
            "block_access_to_admin",
            "stop_serving_flags",
            "api_limit_restriction_enabled",
            "api_limit_grace_period_used",
            "api_limit_access_blocked",
            "overage_billing_eligible",
        )
        extra_kwargs = {
            "targeting_key": {"write_only": True},
        }

    def update(
        self,
        instance: Organisation,
        validated_data: dict[str, typing.Any],
    ) -> Organisation:
        # The targeting key pins the organisation's experiment bucketing;
        # accepting it on update would make experiment arms mutable.
        validated_data.pop("targeting_key", None)
        return super().update(instance, validated_data)  # type: ignore[no-any-return]

    @extend_schema_field({"type": "string", "nullable": True})
    def get_role(self, instance):  # type: ignore[no-untyped-def]
        if self.context.get("request"):
            user = self.context["request"].user
            return user.get_organisation_role(instance)

    @extend_schema_field({"type": "boolean"})
    def get_api_limit_restriction_enabled(self, instance: Organisation) -> bool:
        return get_api_limit_enforcement(instance).enabled

    @extend_schema_field({"type": "boolean"})
    def get_api_limit_grace_period_used(self, instance: Organisation) -> bool:
        if not settings.ENABLE_API_USAGE_ALERTING:
            return False
        return hasattr(instance, "breached_grace_period")

    @extend_schema_field({"type": "boolean"})
    def get_api_limit_access_blocked(self, instance: Organisation) -> bool:
        return hasattr(instance, "api_limit_access_block")

    @extend_schema_field({"type": "boolean"})
    def get_overage_billing_eligible(self, instance: Organisation) -> bool:
        return is_overage_billing_eligible(instance)


class OrganisationSerializerBasic(serializers.ModelSerializer):  # type: ignore[type-arg]
    class Meta:
        model = Organisation
        fields = ("id", "name")


class UserOrganisationSerializer(serializers.ModelSerializer):  # type: ignore[type-arg]
    organisation = OrganisationSerializerBasic(read_only=True)

    class Meta:
        model = UserOrganisation
        fields = ("role", "organisation", "is_active")
        read_only_fields = ("is_active",)


class InviteSerializerFull(serializers.ModelSerializer):  # type: ignore[type-arg]
    class InvitedBySerializer(serializers.ModelSerializer):  # type: ignore[type-arg]
        class Meta:
            model = FFAdminUser
            fields = ("id", "email", "first_name", "last_name")

    invited_by = InvitedBySerializer()

    class Meta:
        model = Invite
        fields = (
            "id",
            "email",
            "role",
            "date_created",
            "invited_by",
            "permission_groups",
        )


class _PermissionGroupPKRelatedField(
    serializers.PrimaryKeyRelatedField[UserPermissionGroup]
):
    def get_queryset(self) -> QuerySet[UserPermissionGroup]:
        return UserPermissionGroup.objects.filter(
            organisation__id=self.context["organisation"]
        )


class InviteSerializer(serializers.ModelSerializer):  # type: ignore[type-arg]
    permission_groups = _PermissionGroupPKRelatedField(
        many=True, required=False, allow_null=True, allow_empty=True
    )

    class Meta:
        model = Invite
        fields = ("id", "email", "role", "date_created", "permission_groups")
        read_only_fields = ("id", "date_created")

    def validate(self, attrs: typing.Any) -> typing.Any:
        if Invite.objects.filter(
            email=attrs["email"], organisation__id=self.context["organisation"]
        ).exists():
            raise serializers.ValidationError(
                {"email": "Invite for email %s already exists" % attrs["email"]}
            )
        return super(InviteSerializer, self).validate(attrs)


class MultiInvitesSerializer(serializers.Serializer):  # type: ignore[type-arg]
    invites = InviteSerializer(many=True, required=False)
    emails = serializers.ListSerializer(child=serializers.EmailField(), required=False)  # type: ignore[var-annotated]

    def create(self, validated_data):  # type: ignore[no-untyped-def]
        organisation = self._get_organisation()  # type: ignore[no-untyped-call]
        user = self._get_invited_by()  # type: ignore[no-untyped-call]

        invites = validated_data.get("invites", [])

        # for backwards compatibility, allow emails to be sent as a list of strings still
        for email in validated_data.get("emails", []):
            invites.append({"email": email, "role": OrganisationRole.USER.name})

        created_invites = []
        for invite in invites:
            data = {
                **invite,
                "invited_by": user,
                "organisation": organisation,
            }
            permission_groups = data.pop("permission_groups", [])
            created_invite = Invite.objects.create(**data)
            created_invite.permission_groups.set(permission_groups)

            created_invites.append(created_invite)

        # return the created_invites to serialize the data back to the front end
        return created_invites

    def to_representation(self, instance):  # type: ignore[no-untyped-def]
        # Return the invites in a dictionary since the serializer expects a single instance to be returned, not a list
        return {"invites": [InviteSerializerFull(invite).data for invite in instance]}

    def validate(self, attrs):  # type: ignore[no-untyped-def]
        for email in attrs.get("emails", []):
            if Invite.objects.filter(  # type: ignore[misc]
                email=email, organisation__id=self.context.get("organisation")
            ).exists():
                raise serializers.ValidationError(
                    {"emails": "Invite for email %s already exists" % email}
                )
        return super(MultiInvitesSerializer, self).validate(attrs)

    def _get_invited_by(self):  # type: ignore[no-untyped-def]
        return self.context.get("request").user if self.context.get("request") else None  # type: ignore[union-attr]

    def _get_organisation(self):  # type: ignore[no-untyped-def]
        try:
            return Organisation.objects.get(pk=self.context.get("organisation"))
        except Organisation.DoesNotExist:
            raise serializers.ValidationError({"emails": "Invalid organisation."})


class UpdateSubscriptionSerializer(serializers.Serializer):  # type: ignore[type-arg]
    hosted_page_id = serializers.CharField()

    def create(self, validated_data):  # type: ignore[no-untyped-def]
        """
        Get the subscription data from Chargebee hosted page and store in the subscription
        """
        organisation = self._get_organisation()  # type: ignore[no-untyped-call]

        if settings.ENABLE_CHARGEBEE:
            subscription_data = get_subscription_data_from_hosted_page(
                hosted_page_id=validated_data["hosted_page_id"]
            )

            if subscription_data:
                Subscription.objects.update_or_create(
                    organisation=organisation, defaults=subscription_data
                )
                billing_logger.info(
                    "checkout.completed",
                    organisation__id=organisation.id,
                    amplitude__user_id=str(self.context["request"].user.uuid),
                    subscription__plan=subscription_data["plan"],
                    amplitude__group_properties__plan=subscription_data["plan"],
                )
            else:
                raise serializers.ValidationError(
                    {
                        "detail": "Couldn't get subscription information from hosted page."
                    }
                )
        else:
            logger.warning("Chargebee not configured. Not verifying hosted page.")

        return organisation

    def update(self, instance, validated_data):  # type: ignore[no-untyped-def]
        pass

    def _get_organisation(self):  # type: ignore[no-untyped-def]
        try:
            return Organisation.objects.get(pk=self.context.get("organisation"))
        except Organisation.DoesNotExist:
            raise serializers.ValidationError("Invalid organisation.")


class PortalUrlSerializer(serializers.Serializer):  # type: ignore[type-arg]
    url = serializers.URLField()


class OrganisationWebhookSerializer(serializers.ModelSerializer):  # type: ignore[type-arg]
    class Meta:
        model = OrganisationWebhook
        fields = ("id", "url", "enabled", "secret", "created_at", "updated_at")
        read_only_fields = ("id",)


class InfluxDataSerializer(serializers.Serializer):  # type: ignore[type-arg]
    # todo this have to be changed after moving influxdb_wrapper to marshmallow
    events_list = serializers.ListSerializer(child=serializers.DictField())  # type: ignore[var-annotated]


class InfluxDataQuerySerializer(serializers.Serializer):  # type: ignore[type-arg]
    project_id = serializers.IntegerField(required=False)
    environment_id = serializers.IntegerField(required=False)


class GetHostedPageForSubscriptionUpgradeSerializer(serializers.Serializer):  # type: ignore[type-arg]
    plan_id = serializers.CharField(write_only=True)
    subscription_id = serializers.CharField(write_only=True)

    url = serializers.URLField(read_only=True)

    def save(self, **kwargs):  # type: ignore[no-untyped-def]
        url = get_hosted_page_url_for_subscription_upgrade(**self.validated_data)
        self.validated_data["url"] = url
        return self.validated_data


class SubscriptionDetailsSerializer(serializers.Serializer):  # type: ignore[type-arg]
    max_seats = serializers.IntegerField(source="seats")
    max_api_calls = serializers.IntegerField(source="api_calls")
    max_projects = serializers.IntegerField(source="projects", allow_null=True)

    payment_source = serializers.ChoiceField(choices=[CHARGEBEE], allow_null=True)

    chargebee_email = serializers.EmailField()

    feature_history_visibility_days = serializers.IntegerField(allow_null=True)
    audit_log_visibility_days = serializers.IntegerField(allow_null=True)


class OrganisationAPIUsageNotificationSerializer(serializers.Serializer):  # type: ignore[type-arg]
    organisation_id = serializers.IntegerField()
    percent_usage = serializers.IntegerField()
    notified_at = serializers.DateTimeField()
