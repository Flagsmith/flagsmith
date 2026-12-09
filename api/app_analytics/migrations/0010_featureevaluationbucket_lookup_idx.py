from django.db import migrations, models

from core.migration_helpers import PostgresOnlyRunSQL


class Migration(migrations.Migration):
    atomic = False

    dependencies = [
        ("app_analytics", "0009_apiusagebucket_host"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.AddIndex(
                    model_name="featureevaluationbucket",
                    index=models.Index(
                        fields=["environment_id", "bucket_size", "created_at"],
                        name="fe_bucket_lookup_idx",
                    ),
                ),
            ],
            database_operations=[
                # Clears an invalid index left by an interrupted concurrent build.
                PostgresOnlyRunSQL(
                    'DROP INDEX CONCURRENTLY IF EXISTS "fe_bucket_lookup_idx";',
                    reverse_sql=migrations.RunSQL.noop,
                ),
                PostgresOnlyRunSQL(
                    'CREATE INDEX CONCURRENTLY "fe_bucket_lookup_idx" '
                    'ON "app_analytics_featureevaluationbucket" '
                    '("environment_id", "bucket_size", "created_at");',
                    reverse_sql='DROP INDEX CONCURRENTLY IF EXISTS "fe_bucket_lookup_idx";',
                ),
            ],
        ),
    ]
