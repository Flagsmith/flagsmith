from django.contrib.postgres.operations import (
    AddIndexConcurrently,
    RemoveIndexConcurrently,
)
from django.db import migrations, models


class Migration(migrations.Migration):
    atomic = False

    dependencies = [
        ("audit", "0017_add_organisation_id_index"),
    ]

    operations = [
        # An interrupted build leaves an invalid index behind
        migrations.RunSQL(
            'DROP INDEX CONCURRENTLY IF EXISTS "audit_organisation_created_idx"',
            reverse_sql=migrations.RunSQL.noop,
        ),
        AddIndexConcurrently(
            model_name="auditlog",
            index=models.Index(
                fields=["organisation", "-created_date"],
                name="audit_organisation_created_idx",
            ),
        ),
        RemoveIndexConcurrently(
            model_name="auditlog",
            name="audit_organisation_idx",
        ),
    ]
