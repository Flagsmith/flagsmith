import json
from typing import Any

import structlog
from common.core.utils import is_saas
from django.conf import settings
from djoser.conf import settings as djoser_settings  # type: ignore[import-untyped]
from djoser.serializers import (  # type: ignore[import-untyped]
    TokenCreateSerializer,
    UserCreateSerializer,
)
from rest_framework import serializers
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import PermissionDenied, ValidationError

from custom_auth.signals import user_login_password_rejected
from e2etests.helpers import is_e2e_request
from organisations.invites.models import Invite, InviteLink
from users.auth_type import AuthType
from users.constants import DEFAULT_DELETE_ORPHAN_ORGANISATIONS_VALUE
from users.models import FFAdminUser, SignUpType

from .constants import (
    EMAIL_NOT_VERIFIED_ERROR,
    EMAIL_NOT_VERIFIED_ERROR_KEY,
    FIELD_BLANK_ERROR,
    INVALID_PASSWORD_ERROR,
    USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE,
)

logger = structlog.get_logger("auth")


class CustomTokenSerializer(serializers.ModelSerializer):  # type: ignore[type-arg]
    class Meta:
        model = Token
        fields = ("key",)


class CustomTokenCreateSerializer(TokenCreateSerializer):  # type: ignore[misc]
    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        """Validate credentials input.

        Overrides djoser so that activation state can't be probed without a valid password."""
        try:
            return super().validate(attrs)  # type: ignore[no-any-return]
        except ValidationError as error:
            if not (username := attrs.get(djoser_settings.LOGIN_FIELD)):
                raise  # pragma: no cover
            try:
                user = FFAdminUser.objects.get_by_natural_key(username)
            except FFAdminUser.DoesNotExist:
                logger.info(
                    "login.failed",
                    auth_type=AuthType.EMAIL.value,
                    reason="invalid_credentials",
                )
                raise error from None
            log = logger.bind(
                amplitude__user_id=str(user.uuid),
                auth_type=AuthType.EMAIL.value,
            )
            if not (password := attrs.get("password")) or not user.check_password(
                password
            ):
                user_login_password_rejected.send(sender=user.__class__, user=user)
                log.info("login.failed", reason="invalid_credentials")
                raise
            if not user.is_active:
                log.info("login.failed", reason="email_not_verified")
                raise ValidationError(
                    {EMAIL_NOT_VERIFIED_ERROR_KEY: [EMAIL_NOT_VERIFIED_ERROR]}
                )
            log.info("login.failed", reason="invalid_credentials")
            raise


class InviteLinkValidationMixin:
    invite_hash = serializers.CharField(required=False, write_only=True)

    def _validate_registration_invite(self, email: str, sign_up_type: str) -> None:
        if settings.ALLOW_REGISTRATION_WITHOUT_INVITE:
            return

        valid = False

        match sign_up_type:
            case SignUpType.INVITE_LINK.value:
                valid = InviteLink.objects.filter(
                    hash=self.initial_data.get("invite_hash")  # type: ignore[attr-defined]
                ).exists()
            case SignUpType.INVITE_EMAIL.value:
                valid = Invite.objects.filter(email__iexact=email.lower()).exists()

        if not valid:
            raise PermissionDenied(USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE)


class CustomUserCreateSerializer(UserCreateSerializer, InviteLinkValidationMixin):  # type: ignore[misc]
    signup_anonymous_id = serializers.CharField(
        write_only=True, required=False, max_length=64
    )

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        if not settings.COOKIE_AUTH_ENABLED:
            self.fields["key"] = serializers.SerializerMethodField()

        if not is_saas():
            self.fields["superuser"] = serializers.BooleanField(
                write_only=True, required=False
            )

    class Meta(UserCreateSerializer.Meta):  # type: ignore[misc]
        fields = UserCreateSerializer.Meta.fields + (
            "is_active",
            "marketing_consent_given",
            "uuid",
            "signup_anonymous_id",
        )
        read_only_fields = ("is_active", "uuid", "marketing_consent_given")
        write_only_fields = ("sign_up_type",)
        extra_kwargs = {
            "email": {
                "validators": list[object](),
            }
        }

    def validate(self, attrs):  # type: ignore[no-untyped-def]
        if signup_anonymous_id := attrs.pop("signup_anonymous_id", None):
            attrs["onboarding_data"] = json.dumps(
                {"signup_anonymous_id": signup_anonymous_id}
            )

        email = attrs.get("email", "")
        self._validate_registration_invite(
            email=email, sign_up_type=attrs.get("sign_up_type")
        )

        if FFAdminUser.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                {"email": "Email already exists. Please log in."},
                code="email_exists",
            )

        attrs = super().validate(attrs)
        email = attrs.get("email")
        if attrs.get("superuser"):
            if FFAdminUser.objects.exists():
                raise serializers.ValidationError(
                    {
                        "superuser": (
                            "A superuser can only be created through this  "
                            "endpoint if no other users exist."
                        )
                    }
                )

        if settings.AUTH_CONTROLLER_INSTALLED:
            from auth_controller.controller import (  # type: ignore[import-not-found,import-untyped,unused-ignore]
                is_authentication_method_valid,
            )

            is_authentication_method_valid(
                self.context.get("request"), email=email, raise_exception=True
            )

        attrs["email"] = email.lower()
        return attrs

    def perform_create(self, validated_data: dict[str, Any]) -> FFAdminUser:
        user: FFAdminUser = super().perform_create(validated_data)
        if not user.is_active and is_e2e_request(self.context.get("request")):
            user.is_active = True
            user.save(update_fields=["is_active"])
        return user

    def save(self) -> FFAdminUser:
        instance = super().save()
        if "view" in self.context:
            self.context["view"].user = instance
        return instance  # type: ignore[no-any-return]

    @staticmethod
    def get_key(instance: FFAdminUser) -> str | None:
        # An inactive user's token authenticates nothing, so don't mint one.
        if not instance.is_active:
            return None
        token, _ = Token.objects.get_or_create(user=instance)
        return token.key  # type: ignore[no-any-return]


class CustomUserDelete(serializers.Serializer):  # type: ignore[type-arg]
    current_password = serializers.CharField(
        style={"input_type": "password"},
        required=False,
        allow_null=True,
        allow_blank=True,
    )

    default_error_messages = {
        "invalid_password": INVALID_PASSWORD_ERROR,
        "field_blank": FIELD_BLANK_ERROR,
    }

    def validate_current_password(self, value):  # type: ignore[no-untyped-def]
        user_auth_type = self.context["request"].user.auth_type
        if (
            user_auth_type == AuthType.GOOGLE.value
            or user_auth_type == AuthType.GITHUB.value
        ):
            return value

        if not value:
            return self.fail("field_blank")

        is_password_valid = self.context["request"].user.check_password(value)
        if is_password_valid:
            return value
        else:
            self.fail("invalid_password")

    delete_orphan_organisations = serializers.BooleanField(
        default=DEFAULT_DELETE_ORPHAN_ORGANISATIONS_VALUE, required=False
    )
