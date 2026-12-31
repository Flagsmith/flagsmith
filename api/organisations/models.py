import re
from datetime import datetime, timedelta
from typing import Any, NamedTuple

import structlog
from common.core.utils import is_enterprise, is_saas
from dateutil.relativedelta import relativedelta
from django.conf import settings
from django.core.cache import caches
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from django_lifecycle import (  # type: ignore[import-untyped]
    AFTER_CREATE,
    AFTER_SAVE,
    AFTER_UPDATE,
    BEFORE_DELETE,
    LifecycleModelMixin,
    hook,
)
from openfeature.evaluation_context import EvaluationContext
from simple_history.models import HistoricalRecords  # type: ignore[import-untyped]

from core.models import SoftDeleteExportableModel
from features.versioning.constants import DEFAULT_VERSION_LIMIT_DAYS
from integrations.lead_tracking.hubspot.tasks import (
    track_hubspot_lead_v2,
)
from organisations.chargebee import (  # type: ignore[attr-defined]
    get_customer_id_from_subscription_id,
    get_max_api_calls_for_plan,
    get_max_seats_for_plan,
    get_plan_meta_data,
    get_portal_url,
    get_subscription_metadata_from_id,
)
from organisations.chargebee.chargebee import add_single_seat
from organisations.chargebee.chargebee import (
    cancel_subscription as cancel_chargebee_subscription,
)
from organisations.chargebee.metadata import ChargebeeObjMetadata
from organisations.subscriptions.constants import (
    CHARGEBEE,
    FREE_PLAN_ID,
    FREE_PLAN_SUBSCRIPTION_METADATA,
    MAX_API_CALLS_IN_FREE_PLAN,
    MAX_SEATS_IN_FREE_PLAN,
    MAX_SEATS_IN_SCALE_UP_PLAN,
    PLAN_RANK,
    SUBSCRIPTION_BILLING_STATUSES,
    SUBSCRIPTION_PAYMENT_METHODS,
    TRIAL_SUBSCRIPTION_ID,
    XERO,
    SubscriptionPlanFamily,
)
from organisations.subscriptions.exceptions import (
    SubscriptionDoesNotSupportSeatUpgrade,
)
from organisations.subscriptions.metadata import BaseSubscriptionMetadata
from organisations.subscriptions.xero.metadata import XeroSubscriptionMetadata
from webhooks.models import AbstractBaseExportableWebhookModel

logger = structlog.get_logger("organisations")
billing_logger = structlog.get_logger("billing")

environment_cache = caches[settings.ENVIRONMENT_CACHE_NAME]


class BillingPeriod(NamedTuple):
    start: datetime
    end: datetime


class OrganisationRole(models.TextChoices):
    ADMIN = ("ADMIN", "Admin")
    USER = ("USER", "User")


class Organisation(LifecycleModelMixin, SoftDeleteExportableModel):  # type: ignore[django-manager-missing,misc]
    name = models.CharField(max_length=2000)
    has_requested_features = models.BooleanField(default=False)
    webhook_notification_email = models.EmailField(null=True, blank=True)
    created_date = models.DateTimeField("DateCreated", auto_now_add=True)
    alerted_over_plan_limit = models.BooleanField(default=False)
    stop_serving_flags = models.BooleanField(
        default=False,
        help_text="Enable this to cease serving flags for this organisation.",
    )
    restrict_project_create_to_admin = models.BooleanField(default=False)
    persist_trait_data = models.BooleanField(
        default=settings.DEFAULT_ORG_STORE_TRAITS_VALUE,
        help_text="Disable this if you don't want Flagsmith "
        "to store trait data for this org's identities.",
    )
    block_access_to_admin = models.BooleanField(
        default=False,
        help_text="Enable this to block all the access to admin "
        "interface for the organisation",
    )
    feature_analytics = models.BooleanField(
        default=False, help_text="Record feature analytics in InfluxDB"
    )
    force_2fa = models.BooleanField(default=False)
    targeting_key = models.CharField(
        max_length=64,
        null=True,
        blank=True,
        help_text="Flagsmith-on-Flagsmith targeting key. Immutable; org.<id> is used when unset.",
    )

    class Meta:
        ordering = ["id"]

    def __str__(self):  # type: ignore[no-untyped-def]
        return "Org %s (#%s)" % (self.name, self.id)

    # noinspection PyTypeChecker
    def get_unique_slug(self):  # type: ignore[no-untyped-def]
        return str(self.id) + "-" + self.name

    @property
    def num_seats(self) -> int:
        return self.userorganisation_set.filter(is_active=True).count()

    def has_paid_subscription(self) -> bool:
        # Includes subscriptions that are canceled.
        # See is_paid for active paid subscriptions only.
        return hasattr(self, "subscription") and bool(self.subscription.subscription_id)

    def has_subscription_information_cache(self) -> bool:
        return hasattr(self, "subscription_information_cache") and bool(
            self.subscription_information_cache
        )

    def has_enterprise_licence(self) -> bool:
        return is_enterprise() and hasattr(self, "licence")

    @property
    def is_paid(self):  # type: ignore[no-untyped-def]
        # A self-hosted licence is the entitlement in its own right; it has no
        # billing provider, so there is no subscription_id to check.
        if self.has_enterprise_licence():
            return True
        return (
            self.has_paid_subscription() and self.subscription.cancellation_date is None
        )

    def has_enterprise_subscription(self) -> bool:
        return self.is_paid and self.subscription.is_enterprise

    @property
    def openfeature_evaluation_context(self) -> EvaluationContext:
        return EvaluationContext(
            targeting_key=self.targeting_key or f"org.{self.id}",
            attributes={
                "organisation.id": self.id,
                "organisation.name": self.name,
                "subscription.plan": self.subscription.plan or "",
            },
        )

    def over_plan_seats_limit(self, additional_seats: int = 0) -> bool:
        subscription_metadata = self.subscription.get_subscription_metadata()
        return self.num_seats + additional_seats > subscription_metadata.seats

    def reset_alert_status(self):  # type: ignore[no-untyped-def]
        self.alerted_over_plan_limit = False
        self.save()

    def is_auto_seat_upgrade_available(self) -> bool:
        return self.subscription.can_auto_upgrade_seats

    @hook(BEFORE_DELETE)
    def cancel_subscription(self):  # type: ignore[no-untyped-def]
        if self.has_paid_subscription():
            self.subscription.prepare_for_cancel()

    @hook(AFTER_CREATE)
    def create_subscription(self):  # type: ignore[no-untyped-def]
        Subscription.objects.create(organisation=self)

    @hook(AFTER_CREATE)
    def create_subscription_cache(self):  # type: ignore[no-untyped-def]
        if is_saas() and not self.has_subscription_information_cache():
            OrganisationSubscriptionInformationCache.objects.create(organisation=self)

    @hook(AFTER_SAVE)
    def clear_environment_caches(self):  # type: ignore[no-untyped-def]
        from environments.models import Environment

        environment_cache.delete_many(
            list(
                Environment.objects.filter(project__organisation=self).values_list(
                    "api_key", flat=True
                )
            )
        )

    @hook(AFTER_SAVE, when="stop_serving_flags", has_changed=True)
    def rebuild_environments(self):  # type: ignore[no-untyped-def]
        # Avoid circular imports.
        from environments.models import Environment
        from environments.tasks import rebuild_environment_document

        for environment_id in Environment.objects.filter(
            project__organisation=self
        ).values_list("id", flat=True):
            rebuild_environment_document.delay(args=(environment_id,))

    def cancel_users(self) -> None:
        """
        Reduce the organisation to the single seat the free plan allows.

        The retained member must hold an active membership, otherwise the
        organisation would be left with nobody able to access it.
        """
        active_memberships = UserOrganisation.objects.filter(
            organisation=self,
            is_active=True,
        )
        remaining_seat_holder = (
            active_memberships.filter(role=OrganisationRole.ADMIN)
            .order_by("date_joined")
            .first()
            or active_memberships.order_by("date_joined").first()
        )
        if remaining_seat_holder is None:
            # No seat is in use, so there is nothing to cancel down to.
            return

        UserOrganisation.objects.filter(
            organisation=self,
        ).exclude(id=remaining_seat_holder.id).delete()


class UserOrganisation(LifecycleModelMixin, models.Model):  # type: ignore[misc]
    user = models.ForeignKey("users.FFAdminUser", on_delete=models.CASCADE)
    organisation = models.ForeignKey(Organisation, on_delete=models.CASCADE)
    date_joined = models.DateTimeField(auto_now_add=True)
    role = models.CharField(max_length=50, choices=OrganisationRole.choices)
    is_active = models.BooleanField(
        default=True,
        help_text=(
            "Inactive members can still log in, but cannot access the "
            "organisation, and do not count towards its seat limit."
        ),
    )

    class Meta:
        unique_together = (
            "user",
            "organisation",
        )

    @hook(AFTER_CREATE)
    def register_hubspot_lead_tracking(self):  # type: ignore[no-untyped-def]
        if settings.ENABLE_HUBSPOT_LEAD_TRACKING:
            track_hubspot_lead_v2.delay(
                args=(
                    self.user.id,
                    self.organisation.id,
                ),
                delay_until=timezone.now() + timedelta(minutes=3),
            )


class Subscription(LifecycleModelMixin, SoftDeleteExportableModel):  # type: ignore[misc]
    # Even though it is not enforced at the database level,
    # every organisation has a subscription.
    organisation = models.OneToOneField(
        Organisation, on_delete=models.CASCADE, related_name="subscription"
    )
    subscription_id = models.CharField(max_length=100, blank=True, null=True)
    subscription_date = models.DateTimeField(blank=True, null=True)
    plan = models.CharField(max_length=100, null=True, blank=True, default=FREE_PLAN_ID)
    max_seats = models.IntegerField(default=MAX_SEATS_IN_FREE_PLAN)
    max_api_calls = models.BigIntegerField(default=MAX_API_CALLS_IN_FREE_PLAN)
    cancellation_date = models.DateTimeField(blank=True, null=True)
    customer_id = models.CharField(max_length=100, blank=True, null=True)

    # Free and cancelled subscriptions are blank.
    billing_status = models.CharField(
        max_length=20,
        choices=SUBSCRIPTION_BILLING_STATUSES,
        blank=True,
        null=True,
    )
    payment_method = models.CharField(
        max_length=20,
        choices=SUBSCRIPTION_PAYMENT_METHODS,
        blank=True,
        null=True,
    )
    notes = models.CharField(max_length=500, blank=True, null=True)

    # Intentionally avoid the AuditLog for subscriptions.
    history = HistoricalRecords()

    def update_plan(self, plan_id: str) -> None:
        plan_metadata = get_plan_meta_data(plan_id)
        self.cancellation_date = None
        self.plan = plan_id
        self.max_seats = get_max_seats_for_plan(plan_metadata)
        self.max_api_calls = get_max_api_calls_for_plan(plan_metadata)
        self.save()

    @property
    def can_auto_upgrade_seats(self) -> bool:
        return (
            is_saas()
            and self.subscription_plan_family == SubscriptionPlanFamily.SCALE_UP
            and self.organisation.num_seats < MAX_SEATS_IN_SCALE_UP_PLAN
        )

    @property
    def has_active_billing_periods(self) -> bool:
        return (
            self.organisation.has_subscription_information_cache()
            and self.organisation.subscription_information_cache.has_active_billing_periods()
        )

    def get_current_billing_period(self) -> BillingPeriod | None:
        if not self.organisation.has_subscription_information_cache():
            return None
        return self.organisation.subscription_information_cache.get_current_billing_period()

    @property
    def is_free_plan(self) -> bool:
        return self.subscription_plan_family == SubscriptionPlanFamily.FREE

    @property
    def subscription_plan_family(self) -> SubscriptionPlanFamily:
        return SubscriptionPlanFamily.get_by_plan_id(self.plan)  # type: ignore[arg-type]

    @property
    def is_enterprise(self) -> bool:
        return self.subscription_plan_family == SubscriptionPlanFamily.ENTERPRISE

    def get_scaleup_plan_version(self) -> int:
        if match := re.match(r"scale-up-v(\d+)", self.plan or "", re.IGNORECASE):
            return int(match.group(1))
        return 1

    @hook(AFTER_SAVE, when="plan", has_changed=True)
    def update_api_limit_access_block(self):  # type: ignore[no-untyped-def]
        if not getattr(self.organisation, "api_limit_access_block", None):
            return

        self.organisation.api_limit_access_block.delete()
        self.organisation.stop_serving_flags = False
        self.organisation.block_access_to_admin = False
        self.organisation.save()

    # Every plan change saves this model, whether it comes from Chargebee, the
    # sales dashboard, the Django admin or a task. On commit, `initial_value` is
    # the value before the transaction, so saving twice logs once.
    @hook(  # type: ignore[misc]  # django_lifecycle is untyped
        AFTER_UPDATE,
        when_any=["plan", "subscription_id"],
        has_changed=True,
        on_commit=True,
    )
    def log_plan_change(self) -> None:
        previous_plan = self.initial_value("plan")
        previous_plan_family = SubscriptionPlanFamily.get_by_plan_id(previous_plan)
        rank_change = (
            PLAN_RANK[self.subscription_plan_family] - PLAN_RANK[previous_plan_family]
        )
        was_in_trial = self.initial_value("subscription_id") == TRIAL_SUBSCRIPTION_ID
        trial_converted = (
            was_in_trial and not self.is_in_trial() and not self.is_free_plan
        )

        log = billing_logger.bind(
            organisation__id=self.organisation_id,
            subscription__plan=self.plan,
            subscription__previous_plan=previous_plan,
            amplitude__group_properties__plan=self.plan,
        )
        if rank_change > 0 or trial_converted:
            log.info(
                "subscription.upgraded",
                enterprise_trial__started=self.is_in_trial(),
                enterprise_trial__converted=trial_converted,
            )
        elif rank_change < 0 and self.is_free_plan:
            log.info(
                "subscription.churned",
                subscription__was_trial=was_in_trial or self._was_in_chargebee_trial(),
            )
        elif rank_change < 0:
            log.info("subscription.downgraded")

    def _was_in_chargebee_trial(self) -> bool:
        # Chargebee sends no billing term for a trial, only once it is paid for.
        return (
            self.initial_value("payment_method") == CHARGEBEE
            and self.organisation.has_subscription_information_cache()
            and self.organisation.subscription_information_cache.initial_value(
                "current_billing_term_starts_at"
            )
            is None
        )

    def save_as_free_subscription(self):  # type: ignore[no-untyped-def]
        """
        Wipes a subscription to a normal free plan.

        The only normal field that is retained is the notes field.
        """
        self.subscription_id = None
        self.subscription_date = None
        self.plan = FREE_PLAN_ID
        self.max_seats = MAX_SEATS_IN_FREE_PLAN
        self.max_api_calls = MAX_API_CALLS_IN_FREE_PLAN
        self.cancellation_date = None
        self.customer_id = None
        self.billing_status = None
        self.payment_method = None

        self.save()

        if not getattr(self.organisation, "subscription_information_cache", None):
            return

        self.organisation.subscription_information_cache.reset_to_defaults()  # type: ignore[no-untyped-call]
        self.organisation.subscription_information_cache.save()

    def prepare_for_cancel(  # type: ignore[no-untyped-def]
        self, cancellation_date=timezone.now(), update_chargebee=True
    ) -> None:
        """
        This method gets a subscription ready for cancellation.

        If cancellation_date is in the future some aspects are
        reserved for a task after the date has passed.
        """
        # Avoid circular import.
        from organisations.tasks import send_org_subscription_cancelled_alert

        if self.payment_method == CHARGEBEE and update_chargebee:
            cancel_chargebee_subscription(self.subscription_id)  # type: ignore[arg-type]

        send_org_subscription_cancelled_alert.delay(
            kwargs={
                "organisation_name": self.organisation.name,
                "formatted_cancellation_date": cancellation_date.strftime(
                    "%Y-%m-%d %H:%M:%S"
                ),
            }
        )

        if cancellation_date <= timezone.now():
            # Since the date is immediate, wipe data right away.
            self.organisation.cancel_users()
            self.save_as_free_subscription()  # type: ignore[no-untyped-call]
            return

        # Since the date is in the future, a task takes it.
        self.cancellation_date = cancellation_date
        self.billing_status = None
        self.save()

    def get_portal_url(self, redirect_url: str) -> str | None:
        if not self.subscription_id:
            return None

        if not self.customer_id:
            self.customer_id = get_customer_id_from_subscription_id(
                self.subscription_id
            )
            self.save()

        if self.customer_id:
            return get_portal_url(self.customer_id, redirect_url)
        return None

    def get_subscription_metadata(self) -> BaseSubscriptionMetadata:
        if self.is_free_plan:
            # Free plan is the default everywhere, we should prevent
            # increased access for all deployment types on the free
            # plan.
            return FREE_PLAN_SUBSCRIPTION_METADATA

        return (
            self._get_subscription_metadata_for_saas()
            if is_saas()
            else self._get_subscription_metadata_for_self_hosted()
        )

    def _get_subscription_metadata_for_saas(self) -> BaseSubscriptionMetadata:
        if self.payment_method == CHARGEBEE and self.subscription_id:
            return self._get_subscription_metadata_for_chargebee()
        elif self.payment_method == XERO and self.subscription_id:
            return XeroSubscriptionMetadata(
                seats=self.max_seats, api_calls=self.max_api_calls
            )

        # Default fall through here means this is a manually added subscription
        # or for a payment method that is not covered above. In this situation
        # we want the response to be what is stored in the Django database.
        # Note that Free plans are caught in the parent method above.
        if self.organisation.has_subscription_information_cache():
            return self.organisation.subscription_information_cache.as_base_subscription_metadata(
                seats=self.max_seats,
                api_calls=self.max_api_calls,
            )
        return BaseSubscriptionMetadata(
            seats=self.max_seats, api_calls=self.max_api_calls
        )

    def _get_subscription_metadata_for_chargebee(self) -> ChargebeeObjMetadata:
        if self.organisation.has_subscription_information_cache():
            # Getting the data from the subscription information cache because
            # data is guaranteed to be up to date by using a Chargebee webhook.
            cb_metadata = self.organisation.subscription_information_cache.as_chargebee_subscription_metadata()
        else:
            cb_metadata = get_subscription_metadata_from_id(self.subscription_id)  # type: ignore[assignment,arg-type]

        # Pre-v4 Scale-Up customers keep unlimited audit log. Feature
        # history always honours the cache value.
        is_scale_up = self.subscription_plan_family == SubscriptionPlanFamily.SCALE_UP
        if is_scale_up and self.get_scaleup_plan_version() < 4:
            cb_metadata.audit_log_visibility_days = None

        return cb_metadata

    def _get_subscription_metadata_for_self_hosted(self) -> BaseSubscriptionMetadata:
        if self.organisation.has_enterprise_licence():
            licence_information = self.organisation.licence.get_licence_information()
            return BaseSubscriptionMetadata(
                seats=licence_information.num_seats,
                projects=licence_information.num_projects,
                audit_log_visibility_days=None,
                feature_history_visibility_days=None,
            )
        # TODO: Once we've successfully rolled out licences to enterprises
        #       remove this branch to force them into the free plan
        #       if they don't have a licence.
        elif is_enterprise():  # pragma: no cover
            return BaseSubscriptionMetadata(
                seats=self.max_seats,
                api_calls=self.max_api_calls,
                projects=None,
                audit_log_visibility_days=None,
                feature_history_visibility_days=None,
            )

        return FREE_PLAN_SUBSCRIPTION_METADATA

    def add_single_seat(self):  # type: ignore[no-untyped-def]
        if not self.can_auto_upgrade_seats:
            raise SubscriptionDoesNotSupportSeatUpgrade()

        add_single_seat(self.subscription_id, organisation_id=self.organisation_id)  # type: ignore[arg-type]

    def is_in_trial(self) -> bool:
        return self.subscription_id == TRIAL_SUBSCRIPTION_ID


class OrganisationWebhook(AbstractBaseExportableWebhookModel):
    name = models.CharField(max_length=100)
    enabled = models.BooleanField(default=True)
    organisation = models.ForeignKey(
        Organisation, on_delete=models.CASCADE, related_name="webhooks"
    )
    created_at = models.DateTimeField(null=True, auto_now_add=True)
    updated_at = models.DateTimeField(null=True, auto_now=True)

    class Meta:
        ordering = ("id",)  # explicit ordering to prevent pagination warnings


class OrganisationSubscriptionInformationCache(LifecycleModelMixin, models.Model):  # type: ignore[misc]
    """
    Model to hold a cache of an organisation's API usage and their Chargebee plan limits.
    """

    organisation = models.OneToOneField(
        Organisation,
        related_name="subscription_information_cache",
        on_delete=models.CASCADE,
    )
    updated_at = models.DateTimeField(auto_now=True)
    chargebee_updated_at = models.DateTimeField(auto_now=False, null=True)
    influx_updated_at = models.DateTimeField(auto_now=False, null=True)
    current_billing_term_starts_at = models.DateTimeField(auto_now=False, null=True)
    current_billing_term_ends_at = models.DateTimeField(auto_now=False, null=True)

    api_calls_24h = models.IntegerField(default=0)
    api_calls_7d = models.IntegerField(default=0)
    api_calls_30d = models.IntegerField(default=0)

    allowed_seats = models.IntegerField(default=MAX_SEATS_IN_FREE_PLAN)
    allowed_30d_api_calls = models.IntegerField(default=MAX_API_CALLS_IN_FREE_PLAN)
    allowed_projects = models.IntegerField(default=1, blank=True, null=True)

    audit_log_visibility_days = models.IntegerField(default=0, null=True, blank=True)
    feature_history_visibility_days = models.IntegerField(
        default=DEFAULT_VERSION_LIMIT_DAYS, null=True, blank=True
    )

    chargebee_email = models.EmailField(blank=True, max_length=254, null=True)

    @hook(AFTER_SAVE, when="allowed_30d_api_calls", has_changed=True)
    def erase_api_notifications(self):  # type: ignore[no-untyped-def]
        self.organisation.api_usage_notifications.all().delete()

    def upgrade_to_enterprise(self, seats: int, api_calls: int):  # type: ignore[no-untyped-def]
        self.allowed_seats = seats
        self.allowed_30d_api_calls = api_calls

        self.allowed_projects = None
        self.audit_log_visibility_days = None
        self.feature_history_visibility_days = None

    def reset_to_defaults(self):  # type: ignore[no-untyped-def]
        """
        Resets all limits and CB related data to the defaults, leaving the
        usage data intact.
        """
        self.current_billing_term_starts_at = None
        self.current_billing_term_ends_at = None

        self.allowed_seats = MAX_SEATS_IN_FREE_PLAN
        self.allowed_30d_api_calls = MAX_API_CALLS_IN_FREE_PLAN
        self.allowed_projects = 1
        self.audit_log_visibility_days = 0
        self.feature_history_visibility_days = DEFAULT_VERSION_LIMIT_DAYS

        self.chargebee_email = None

    def as_base_subscription_metadata(self, **overrides) -> BaseSubscriptionMetadata:  # type: ignore[no-untyped-def]
        kwargs = {
            **self._get_default_subscription_metadata_kwargs(),
            **overrides,
        }
        return BaseSubscriptionMetadata(**kwargs)

    def as_chargebee_subscription_metadata(self, **overrides) -> ChargebeeObjMetadata:  # type: ignore[no-untyped-def]
        kwargs = {
            **self._get_default_subscription_metadata_kwargs(),
            "chargebee_email": self.chargebee_email,
            **overrides,
        }
        return ChargebeeObjMetadata(**kwargs)

    def _get_default_subscription_metadata_kwargs(self) -> dict[str, Any]:
        return {
            "seats": self.allowed_seats,
            "api_calls": self.allowed_30d_api_calls,
            "projects": self.allowed_projects,
            "audit_log_visibility_days": self.audit_log_visibility_days,
            "feature_history_visibility_days": self.feature_history_visibility_days,
        }

    def has_active_billing_periods(self) -> bool:
        return self.get_current_billing_period() is not None

    def get_current_billing_period(self) -> BillingPeriod | None:
        starts_at = self.current_billing_term_starts_at
        ends_at = self.current_billing_term_ends_at
        if starts_at is None or ends_at is None:
            return None

        now = timezone.now()
        if not starts_at <= now < ends_at:
            logger.warning(
                "billing_term.stale",
                organisation__id=self.organisation_id,
                billing_term__starts_at=starts_at.isoformat(),
                billing_term__ends_at=ends_at.isoformat(),
            )
            return None

        elapsed = relativedelta(now, starts_at)
        months = elapsed.years * 12 + elapsed.months
        # Both ends count from the term start; counting the end from the start
        # of the window loses the original day when a month is too short for it.
        return BillingPeriod(
            start=starts_at + relativedelta(months=months),
            end=starts_at + relativedelta(months=months + 1),
        )


class OrganisationAPIUsageNotification(models.Model):
    organisation = models.ForeignKey(
        Organisation, on_delete=models.CASCADE, related_name="api_usage_notifications"
    )
    percent_usage = models.IntegerField(
        null=False,
        validators=[MinValueValidator(75), MaxValueValidator(500)],
    )
    notified_at = models.DateTimeField(null=True)

    created_at = models.DateTimeField(null=True, auto_now_add=True)
    updated_at = models.DateTimeField(null=True, auto_now=True)


class OrganisationBreachedGracePeriod(models.Model):
    organisation = models.OneToOneField(
        Organisation, on_delete=models.CASCADE, related_name="breached_grace_period"
    )
    created_at = models.DateTimeField(null=True, auto_now_add=True)
    updated_at = models.DateTimeField(null=True, auto_now=True)


class APILimitAccessBlock(models.Model):
    organisation = models.OneToOneField(
        Organisation, on_delete=models.CASCADE, related_name="api_limit_access_block"
    )

    created_at = models.DateTimeField(null=True, auto_now_add=True)
    updated_at = models.DateTimeField(null=True, auto_now=True)


class HubspotOrganisation(models.Model):
    organisation = models.OneToOneField(
        Organisation,
        related_name="hubspot_organisation",
        on_delete=models.CASCADE,
    )
    hubspot_id = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class OrganisationAPIBilling(models.Model):
    """
    Tracks API billing for when accounts go over their API usage
    limits. This model is what allows subsequent billing runs
    to not double bill an organisation for the same use.

    Even though api_overage is charge per 100k API calls, this
    class tracks the actual rounded count of API calls that are
    billed for (i.e., 200000 for an account with 234323 api calls
    and a allowed_30d_api_calls set to 100000, the overage is
    beyond the allowed api calls).
    We're intentionally rounding up to the closest hundred thousand.

    The option to set immediate_invoice means whether or not the
    API billing was processed immediately versus pushed onto the
    subsequent subscription billing period.
    """

    organisation = models.ForeignKey(
        Organisation, on_delete=models.CASCADE, related_name="api_billing"
    )
    api_overage = models.IntegerField(null=False)
    immediate_invoice = models.BooleanField(null=False, default=False)
    billed_at = models.DateTimeField(null=False)

    created_at = models.DateTimeField(null=True, auto_now_add=True)
    updated_at = models.DateTimeField(null=True, auto_now=True)
