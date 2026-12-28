import json
from typing import Any

import structlog
from django.conf import settings
from django.dispatch import Signal, receiver
from django.utils import timezone
from djoser.signals import user_activated  # type: ignore[import-untyped]
from openfeature.evaluation_context import EvaluationContext

from integrations.flagsmith.client import get_openfeature_client
from integrations.lead_tracking.hubspot.tasks import (
    create_hubspot_contact_for_user,
)
from users.auth_type import AuthType
from users.models import FFAdminUser

logger = structlog.get_logger("auth")

user_password_changed = Signal()
user_login_password_verified = Signal()
user_login_password_rejected = Signal()
user_login_2fa_code_verified = Signal()
user_login_2fa_code_rejected = Signal()
user_login_sso_completed = Signal()
user_2fa_enabled = Signal()
user_2fa_disabled = Signal()


@receiver(user_activated)
def log_user_activated(
    user: FFAdminUser,
    **kwargs: Any,
) -> None:
    logger.info(
        "user.activated",
        amplitude__user_id=str(user.uuid),
        auth_type=AuthType.EMAIL.value,
        seconds_since_signup=int((timezone.now() - user.date_joined).total_seconds()),
    )


@receiver(user_login_password_verified)
def log_password_verified(
    user: FFAdminUser,
    is_2fa_required: bool,
    **kwargs: Any,
) -> None:
    if not is_2fa_required:
        logger.info(
            "login.succeeded",
            amplitude__user_id=str(user.uuid),
            auth_type=AuthType.EMAIL.value,
            mfa_used=False,
        )


@receiver(user_login_password_rejected)
def log_password_rejected(
    user: FFAdminUser,
    **kwargs: Any,
) -> None:
    logger.info(
        "login.failed",
        amplitude__user_id=str(user.uuid),
        auth_type=AuthType.EMAIL.value,
        reason="invalid_credentials",
    )


@receiver(user_login_2fa_code_verified)
def log_mfa_code_verified(
    user: FFAdminUser,
    **kwargs: Any,
) -> None:
    logger.info(
        "login.succeeded",
        amplitude__user_id=str(user.uuid),
        auth_type=AuthType.EMAIL.value,
        mfa_used=True,
    )


@receiver(user_login_2fa_code_rejected)
def log_mfa_code_rejected(
    user: FFAdminUser,
    **kwargs: Any,
) -> None:
    logger.info(
        "login.failed",
        amplitude__user_id=str(user.uuid),
        auth_type=AuthType.EMAIL.value,
        reason="mfa_invalid_code",
    )


@receiver(user_login_sso_completed)
def log_sso_completed(
    user: FFAdminUser,
    auth_type: AuthType,
    is_new_user: bool = False,
    **kwargs: Any,
) -> None:
    log = logger.bind(
        amplitude__user_id=str(user.uuid),
        auth_type=auth_type.value,
    )
    if is_new_user:
        log.info(
            "user.signed_up",
            sign_up_type=user.sign_up_type,
            email_verification_required=False,
        )
    else:
        log.info("login.succeeded", mfa_used=False)


@receiver(user_activated)
def create_hubspot_contact_on_activation(
    user: FFAdminUser,
    **kwargs: Any,
) -> None:
    if settings.ENABLE_HUBSPOT_LEAD_TRACKING:
        create_hubspot_contact_for_user.delay(args=(user.id,))


@receiver(user_activated)
def track_signup_conversion_on_activation(
    user: FFAdminUser,
    **kwargs: Any,
) -> None:
    onboarding = json.loads(user.onboarding_data) if user.onboarding_data else {}
    if not (signup_anonymous_id := onboarding.get("signup_anonymous_id")):
        return
    get_openfeature_client().track(
        "signup_activated",
        evaluation_context=EvaluationContext(targeting_key=signup_anonymous_id),
    )
