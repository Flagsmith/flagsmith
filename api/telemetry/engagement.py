import typing

import structlog
from common.core.utils import is_saas
from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser
from django.core.cache import caches
from django.utils import timezone

from api_keys.user import APIKeyUser
from organisations.models import Organisation
from telemetry.types import ActivityAction, ClientName
from users.models import FFAdminUser

logger = structlog.get_logger("engagement")


def log_organisation_activity(
    *,
    organisation_id: int,
    user: AbstractBaseUser | APIKeyUser,
    client: ClientName,
    action: ActivityAction,
) -> None:
    """
    Log that `user` was active in an organisation.

    Logs once per UTC day for each user, client and action. The day's activity
    is remembered by each API process separately, so an event can repeat: count
    unique users or organisations, not events.
    """
    log = logger.bind(
        organisation__id=organisation_id,
        client=client,
        action=action,
    )
    if getattr(user, "is_master_api_key_user", False):
        actor = f"key:{typing.cast(APIKeyUser, user).key.id}"
    else:
        actor = str(typing.cast(FFAdminUser, user).uuid)
        log = log.bind(amplitude__user_id=actor)

    today = timezone.now().date().isoformat()
    if not caches[settings.ENGAGEMENT_CACHE_NAME].add(
        f"{today}:{organisation_id}:{actor}:{client}:{action}", True
    ):
        return

    log.info("organisation.active")


def log_paid_organisations_usage() -> None:
    """
    Log how much each paying organisation's applications call the SDK API.

    Organisations without any calls are logged too, as they may be about to churn.
    Organisations whose usage was never measured are left out, as that isn't zero.
    """
    if not is_saas():
        return

    for organisation in Organisation.objects.filter(
        subscription_information_cache__isnull=False,
    ).select_related("subscription", "subscription_information_cache"):
        if organisation.subscription.is_free_plan:
            continue

        usage = organisation.subscription_information_cache
        logger.info(
            "organisation.usage_measured",
            organisation__id=organisation.id,
            subscription__plan=organisation.subscription.plan,
            api_calls_7d=usage.api_calls_7d,
            api_calls_30d=usage.api_calls_30d,
        )
