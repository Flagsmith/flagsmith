from django.apps.registry import Apps
from django.db import migrations, models
from django.db.backends.base.schema import BaseDatabaseSchemaEditor


def restore_audiences(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    # `audience` is required again after reversing, and unique per live issuer,
    # so give trust relationships created without one an audience of their own
    # that no token requests.
    TrustRelationship = apps.get_model("trust_relationships", "TrustRelationship")
    for trust_relationship in TrustRelationship.objects.filter(audience__isnull=True):
        trust_relationship.audience = (
            f"urn:flagsmith:trust-relationship:{trust_relationship.id}"
        )
        trust_relationship.save(update_fields=["audience"])


class Migration(migrations.Migration):
    dependencies = [
        ("trust_relationships", "0001_initial"),
    ]

    operations = [
        migrations.AlterField(
            model_name="trustrelationship",
            name="audience",
            field=models.CharField(
                blank=True,
                editable=False,
                help_text=(
                    "Legacy: expected `aud` claim for exchanges that don't name "
                    "an organisation."
                ),
                max_length=500,
                null=True,
            ),
        ),
        migrations.RunPython(migrations.RunPython.noop, reverse_code=restore_audiences),
    ]
