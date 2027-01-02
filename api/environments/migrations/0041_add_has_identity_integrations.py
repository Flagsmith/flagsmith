from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("environments", "0040_add_stored_environment_document_table"),
    ]

    operations = [
        migrations.AddField(
            model_name="storedenvironmentdocument",
            name="has_identity_integrations",
            field=models.BooleanField(db_default=False, default=False),
        ),
    ]
