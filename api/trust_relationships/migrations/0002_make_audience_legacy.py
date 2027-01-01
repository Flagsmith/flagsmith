from django.db import migrations, models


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
    ]
