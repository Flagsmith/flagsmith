import structlog
from django.db import transaction
from django.utils import timezone
from openfeature.evaluation_context import EvaluationContext
from openfeature.track import TrackingEventDetails

from app_analytics.types import KnownSDK
from environments.models import Environment
from integrations.flagsmith.client import get_openfeature_client
from organisations.models import Organisation

logger = structlog.get_logger("onboarding")


def record_environment_first_evaluation(
    environment: Environment,
    sdk_label: KnownSDK,
) -> None:
    """Mark this environment as having been evaluated by a client SDK."""
    log = logger.bind(
        environment__id=environment.id,
        project__id=environment.project_id,
        organisation__id=environment.project.organisation_id,
        sdk__label=sdk_label,
    )

    with transaction.atomic():
        # The environment passed in can be cached, so check the stored one.
        if (
            not Environment.objects.select_for_update()
            .filter(pk=environment.pk, first_evaluated_at__isnull=True)
            .values("pk")
        ):
            # Otherwise requests keep getting here until the cache expires.
            environment.clear_environment_cache()
            log.info("environment.already_evaluated")
            return

        # Only one environment can be the first in its organisation.
        list(
            Organisation.objects.select_for_update()
            .filter(pk=environment.project.organisation_id)
            .values("pk")
        )
        is_first_in_organisation = (
            not Environment.objects.all_with_deleted()
            .filter(
                project__organisation_id=environment.project.organisation_id,
                first_evaluated_at__isnull=False,
            )
            .exists()
        )

        environment.first_evaluated_at = timezone.now()
        environment.first_evaluated_sdk_label = sdk_label
        environment.save(
            update_fields=["first_evaluated_at", "first_evaluated_sdk_label"]
        )

    Environment.write_environment_documents(environment_id=environment.id)

    get_openfeature_client().track(
        "environment.first_evaluated",
        evaluation_context=EvaluationContext(
            targeting_key=environment.project.organisation.openfeature_evaluation_context.targeting_key,
        ),
        tracking_event_details=TrackingEventDetails(
            attributes={"sdk_label": sdk_label},
        ),
    )

    log.info(
        "environment.first_evaluated",
        environment__age_days=(
            environment.first_evaluated_at - environment.created_date
        ).days,
        is_first_in_organisation=is_first_in_organisation,
    )
