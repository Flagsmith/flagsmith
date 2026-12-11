from django.apps.registry import Apps
from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor


def zero_draft_rollout_splits(
    apps: Apps, _: BaseDatabaseSchemaEditor | None = None
) -> None:
    Experiment = apps.get_model("experimentation", "Experiment")
    Condition = apps.get_model("segments", "Condition")
    draft_segment_ids = Experiment.objects.filter(
        status="created",
        deleted_at__isnull=True,
        rollout_segment__isnull=False,
    ).values("rollout_segment_id")
    Condition.objects.filter(
        deleted_at__isnull=True,
        rule__deleted_at__isnull=True,
        operator="PERCENTAGE_SPLIT",
        rule__segment_id__in=draft_segment_ids,
    ).update(value="0.0")


def restore_draft_rollout_splits(
    apps: Apps, _: BaseDatabaseSchemaEditor | None = None
) -> None:
    Experiment = apps.get_model("experimentation", "Experiment")
    Condition = apps.get_model("segments", "Condition")
    draft_experiments = (
        Experiment.objects.filter(
            status="created",
            deleted_at__isnull=True,
            rollout_segment__isnull=False,
            rollout_segment__deleted_at__isnull=True,
        )
        .select_related("rollout_segment")
        .only("rollout_segment_id", "rollout_segment__rules_data")
    )
    for experiment in draft_experiments:
        if rules_data := experiment.rollout_segment.rules_data:
            for condition in rules_data[0].get("conditions", ()):
                if condition["operator"] == "PERCENTAGE_SPLIT":
                    Condition.objects.filter(
                        deleted_at__isnull=True,
                        rule__deleted_at__isnull=True,
                        operator="PERCENTAGE_SPLIT",
                        rule__segment_id=experiment.rollout_segment_id,
                    ).update(value=str(condition["value"] or 0))
                    break


class Migration(migrations.Migration):
    dependencies = [
        ("experimentation", "0021_add_experimentation_usage_daily"),
        ("segments", "0033_add_system_segment_managed_by"),
    ]

    operations = [
        migrations.RunPython(
            zero_draft_rollout_splits,
            restore_draft_rollout_splits,
        ),
    ]
