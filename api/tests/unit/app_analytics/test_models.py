from datetime import datetime
from datetime import timezone as dt_timezone

import pytest
from django.core.exceptions import ValidationError
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from app_analytics.models import (
    APIUsageBucket,
    FeatureEvaluationBucket,
    Resource,
)

pytestmark = pytest.mark.use_analytics_db


def test_api_usage_bucket__overlapping_bucket__raises_validation_error(db):  # type: ignore[no-untyped-def]
    # Given
    created_at = timezone.now()
    bucket_size = 15
    environment_id = 1

    # a bucket
    APIUsageBucket.objects.create(
        resource=Resource.FLAGS,
        bucket_size=bucket_size,
        total_count=10,
        environment_id=environment_id,
        created_at=created_at,
        labels={"key": "value", "key2": "value2"},
    )

    # When & Then
    with pytest.raises(ValidationError):
        APIUsageBucket.objects.create(
            resource=Resource.FLAGS,
            bucket_size=bucket_size,
            total_count=100,
            environment_id=environment_id,
            created_at=created_at,
            labels={"key": "value"},
        )


def test_feature_evaluation_bucket__overlapping_bucket__raises_validation_error(db):  # type: ignore[no-untyped-def]
    # Given
    created_at = timezone.now()
    bucket_size = 15
    environment_id = 1
    feature_name = "test-feature"

    # a bucket
    FeatureEvaluationBucket.objects.create(
        feature_name=feature_name,
        bucket_size=bucket_size,
        total_count=10,
        environment_id=environment_id,
        created_at=created_at,
        labels={"key": "value", "key2": "value2"},
    )

    # When & Then
    with pytest.raises(ValidationError):
        FeatureEvaluationBucket.objects.create(
            feature_name=feature_name,
            bucket_size=bucket_size,
            total_count=100,
            environment_id=environment_id,
            created_at=created_at,
            labels={"key": "value"},
        )


@pytest.mark.parametrize("labels", [{}, {"sdk_type": "python"}])
def test_feature_evaluation_bucket__update_or_create_new_bucket__lookups_use_lookup_index(
    db: None,
    labels: dict[str, str],
) -> None:
    # Given
    connection = connections[FeatureEvaluationBucket.objects.db]
    created_at = datetime(2026, 12, 1, 12, 0, tzinfo=dt_timezone.utc)

    # When
    with CaptureQueriesContext(connection) as context:
        FeatureEvaluationBucket.objects.update_or_create(
            defaults={"total_count": 10},
            environment_id=1,
            feature_name="feature",
            bucket_size=15,
            created_at=created_at,
            labels=labels,
        )

    # Then
    # The row-locking lookup, and the overlap check before insert
    lookups = [
        query["sql"]
        for query in context.captured_queries
        if query["sql"].startswith("SELECT")
    ]
    assert len(lookups) == 2
    with connection.cursor() as cursor:
        # The table is near-empty, so take sequential scans off the table
        # to see whether the planner can use the index at all
        cursor.execute("SET LOCAL enable_seqscan = off")
        for sql in lookups:
            cursor.execute(f"EXPLAIN {sql}")
            plan = "\n".join(row[0] for row in cursor.fetchall())
            assert "fe_bucket_lookup_idx" in plan, plan


def test_feature_evaluation_bucket__same_lookup_columns_different_labels__both_created(
    db: None,
) -> None:
    # Given
    created_at = datetime(2026, 12, 1, 12, 0, tzinfo=dt_timezone.utc)
    lookup_fields = {
        "environment_id": 1,
        "feature_name": "feature",
        "bucket_size": 15,
        "created_at": created_at,
    }
    FeatureEvaluationBucket.objects.create(total_count=10, labels={}, **lookup_fields)

    # When
    FeatureEvaluationBucket.objects.create(
        total_count=5, labels={"sdk_type": "python"}, **lookup_fields
    )

    # Then
    assert FeatureEvaluationBucket.objects.filter(**lookup_fields).count() == 2


def test_feature_evaluation_bucket__longest_multibyte_feature_name__created(
    db: None,
) -> None:
    # Given
    feature_name = "".join(chr(0x10000 + i * 31) for i in range(2000))

    # When
    FeatureEvaluationBucket.objects.create(
        environment_id=1,
        feature_name=feature_name,
        bucket_size=15,
        created_at=datetime(2026, 12, 1, 12, 0, tzinfo=dt_timezone.utc),
        total_count=10,
    )

    # Then
    assert FeatureEvaluationBucket.objects.filter(feature_name=feature_name).exists()
