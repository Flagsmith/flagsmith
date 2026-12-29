from datetime import timedelta

from task_processor.decorators import register_recurring_task

from telemetry.engagement import log_paid_organisations_usage
from telemetry.services import push_usage_snapshots


@register_recurring_task(run_every=timedelta(hours=24))
def push_usage() -> None:
    push_usage_snapshots()


@register_recurring_task(run_every=timedelta(days=7))
def log_weekly_usage() -> None:
    log_paid_organisations_usage()
