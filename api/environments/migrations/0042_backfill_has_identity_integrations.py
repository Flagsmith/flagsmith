from django.apps.registry import Apps
from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor
from django.db.models import Exists, OuterRef, Q


def backfill_has_identity_integrations(
    apps: Apps, schema_editor: BaseDatabaseSchemaEditor
) -> None:
    database = schema_editor.connection.alias
    Environment = apps.get_model("environments", "Environment")
    StoredEnvironmentDocument = apps.get_model(
        "environments", "StoredEnvironmentDocument"
    )

    active_integrations = Q()
    for app_label in (
        "amplitude",
        "heap",
        "mixpanel",
        "rudderstack",
        "segment",
        "webhook",
    ):
        configuration = apps.get_model(app_label, f"{app_label}configuration")
        active_integrations |= Q(
            Exists(
                configuration._base_manager.using(database).filter(
                    environment_id=OuterRef("pk"), deleted_at__isnull=True
                )
            )
        )

    environments = Environment._base_manager.using(database).filter(
        active_integrations, api_key=OuterRef("api_key"), deleted_at__isnull=True
    )
    StoredEnvironmentDocument._base_manager.using(database).filter(
        Exists(environments)
    ).update(has_identity_integrations=True)


class Migration(migrations.Migration):
    dependencies = [
        ("environments", "0041_add_has_identity_integrations"),
        ("amplitude", "0005_amplitudeconfiguration_deleted_at"),
        ("heap", "0003_heapconfiguration_deleted_at"),
        ("mixpanel", "0003_mixpanelconfiguration_deleted_at"),
        ("rudderstack", "0003_rudderstackconfiguration_deleted_at"),
        ("segment", "0004_segmentconfiguration_deleted_at"),
        ("webhook", "0003_webhookconfiguration_deleted_at"),
    ]

    operations = [
        migrations.RunPython(
            backfill_has_identity_integrations, migrations.RunPython.noop
        ),
    ]
