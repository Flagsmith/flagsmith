from dataclasses import asdict
from datetime import datetime
from typing import TYPE_CHECKING, Generic, TypeVar

from django.db import models, transaction
from django.db.models import Q
from django.utils import timezone
from django_lifecycle import (  # type: ignore[import-untyped]
    AFTER_UPDATE,
    LifecycleModelMixin,
    hook,
)

from core.models import SoftDeleteExportableModel
from environments.models import Environment
from experimentation.constants import WAREHOUSE_CONNECTION_NAME_MAX_LENGTH
from experimentation.dataclasses import (
    ExposuresSummary,
    ResultsSummary,
    WarehouseEventStats,
)
from experimentation.fields import EncryptedJSONField
from experimentation.types import MetricDefinition

# A computation's payload is the serialised form of its summary dataclass; the
# concrete subclass binds which one, so record_refresh stays type-safe per panel.
SummaryT = TypeVar("SummaryT", ExposuresSummary, ResultsSummary)


class WarehouseType(models.TextChoices):
    FLAGSMITH = "flagsmith", "Flagsmith"
    SNOWFLAKE = "snowflake", "Snowflake"
    CLICKHOUSE = "clickhouse", "ClickHouse"
    DATABRICKS = "databricks", "Databricks"
    POSTGRES = "postgres", "PostgreSQL"


class WarehouseConnectionStatus(models.TextChoices):
    CREATED = "created", "Created"
    PENDING_CONNECTION = "pending_connection", "Pending Connection"
    CONNECTED = "connected", "Connected"
    ERRORED = "errored", "Errored"


class WarehouseConnection(LifecycleModelMixin, SoftDeleteExportableModel):  # type: ignore[misc]
    environment = models.ForeignKey(
        Environment,
        on_delete=models.CASCADE,
        related_name="warehouse_connections",
    )
    warehouse_type = models.CharField(
        max_length=50,
        choices=WarehouseType.choices,
    )
    status = models.CharField(
        max_length=50,
        choices=WarehouseConnectionStatus.choices,
        default=WarehouseConnectionStatus.CREATED,
    )
    status_detail = models.CharField(max_length=255, null=True, blank=True)
    name = models.CharField(max_length=WAREHOUSE_CONNECTION_NAME_MAX_LENGTH)
    config: models.JSONField[dict[str, object] | None, dict[str, object] | None] = (
        models.JSONField(null=True, blank=True)
    )
    credentials = EncryptedJSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    # Populated at serialization time for flagsmith connections from ClickHouse;
    # never persisted to the database.
    event_stats: "WarehouseEventStats | None" = None

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["environment"],
                condition=models.Q(deleted_at__isnull=True),
                name="unique_active_warehouse_per_env",
            ),
        ]

    @hook(  # type: ignore[misc]
        AFTER_UPDATE,
        when_any=["warehouse_type", "config", "credentials"],
        has_changed=True,
    )
    def clear_delivery_status(self) -> None:
        WarehouseDeliveryStatus.objects.filter(connection=self).delete()


class WarehouseDeliveryStatus(models.Model):
    """Updated by the warehouse-delivery service after each delivery."""

    connection = models.OneToOneField(
        WarehouseConnection,
        on_delete=models.CASCADE,
        primary_key=True,
        related_name="delivery_status",
    )
    status = models.CharField(
        max_length=50,
        choices=WarehouseConnectionStatus.choices,
    )
    detail = models.TextField(null=True, blank=True)
    updated_at = models.DateTimeField()


class SDKExperimentationEvent(models.Model):
    """Columns match experimentation/warehouses/sql/postgres/events.sql, so the same
    queries read both."""

    id = models.BigAutoField(primary_key=True)
    environment_key = models.TextField()
    event = models.TextField()
    feature_name = models.TextField(null=True)
    timestamp = models.DateTimeField()
    collected_at = models.DateTimeField(null=True)
    identifier = models.TextField()
    value = models.TextField(null=True)
    traits = models.TextField(null=True)
    metadata = models.TextField(null=True)
    sdk_language = models.TextField(null=True)
    sdk_version = models.TextField(null=True)

    class Meta:
        indexes = [
            models.Index(
                fields=["environment_key", "event", "feature_name", "timestamp"],
                name="sdk_exp_event_feature_idx",
            ),
            models.Index(
                fields=["environment_key", "event", "identifier", "timestamp"],
                name="sdk_exp_event_identifier_idx",
            ),
        ]


class ExperimentStatus(models.TextChoices):
    CREATED = "created", "Created"
    RUNNING = "running", "Running"
    PAUSED = "paused", "Paused"
    COMPLETED = "completed", "Completed"


class RolloutDecision(models.TextChoices):
    CONTROL = "control", "Control"
    VARIANT = "variant", "Variant"
    DISABLE = "disable", "Disable"


class AudienceMatch(models.TextChoices):
    ANY = "any", "Any"
    ALL = "all", "All"


VALID_STATUS_TRANSITIONS: dict[str, set[str]] = {
    ExperimentStatus.CREATED: {ExperimentStatus.RUNNING},
    ExperimentStatus.RUNNING: {ExperimentStatus.PAUSED, ExperimentStatus.COMPLETED},
    ExperimentStatus.PAUSED: {ExperimentStatus.RUNNING, ExperimentStatus.COMPLETED},
    ExperimentStatus.COMPLETED: set(),
}


class Experiment(LifecycleModelMixin, SoftDeleteExportableModel):  # type: ignore[misc]
    environment = models.ForeignKey(
        Environment,
        on_delete=models.CASCADE,
        related_name="experiments",
    )
    feature = models.ForeignKey(
        "features.Feature",
        on_delete=models.CASCADE,
        related_name="experiments",
    )
    name = models.CharField(max_length=255)
    hypothesis = models.TextField()
    status = models.CharField(
        max_length=50,
        choices=ExperimentStatus.choices,
        default=ExperimentStatus.CREATED,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    started_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    rollout_decision = models.CharField(
        max_length=50,
        choices=RolloutDecision.choices,
        null=True,
        blank=True,
    )
    rollout_variant = models.ForeignKey(
        "multivariate.MultivariateFeatureOption",
        on_delete=models.SET_NULL,
        related_name="+",
        null=True,
        blank=True,
    )
    rollout_segment = models.OneToOneField(
        "segments.Segment",
        on_delete=models.SET_NULL,
        related_name="experiment_rollout",
        null=True,
        blank=True,
    )
    # Their rules are copied into the rollout segment; empty targets everyone.
    audience_segments = models.ManyToManyField(
        "segments.Segment",
        related_name="audience_experiments",
        blank=True,
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["feature", "environment"],
                condition=Q(deleted_at__isnull=True) & ~Q(status="completed"),
                name="unique_active_experiment_per_feature_env",
            ),
        ]

    @hook(AFTER_UPDATE, when_any=["status", "name"], has_changed=True)  # type: ignore[misc]
    def rebuild_environment_document(self) -> None:
        from environments.tasks import rebuild_environment_document

        environment_id = self.environment_id
        transaction.on_commit(
            lambda: rebuild_environment_document.delay(
                kwargs={"environment_id": environment_id},
            )
        )


class ExperimentComputation(models.Model, Generic[SummaryT]):
    """One cached, refreshable warehouse computation per experiment: a single row
    updated in place, frozen once ``is_final``. A failed refresh preserves the
    last good payload so the UI keeps showing real data with a staleness note."""

    as_of = models.DateTimeField(null=True, blank=True)
    payload: models.JSONField[dict[str, object] | None, dict[str, object] | None] = (
        models.JSONField(null=True, blank=True)
    )
    last_error_at = models.DateTimeField(null=True, blank=True)
    refresh_requested_at = models.DateTimeField(null=True, blank=True)

    if TYPE_CHECKING:
        # Each concrete subclass defines this as a OneToOneField; declared here
        # so is_final can read the experiment without the field assignment.
        experiment: "models.OneToOneField[Experiment, Experiment]"

    class Meta:
        abstract = True

    @property
    def is_final(self) -> bool:
        ended_at = self.experiment.ended_at
        return (
            ended_at is not None and self.as_of is not None and self.as_of >= ended_at
        )

    def record_refresh(self, summary: SummaryT, as_of: datetime) -> None:
        self.payload = asdict(summary)
        self.as_of = as_of
        self.last_error_at = None
        self.save(update_fields=["payload", "as_of", "last_error_at"])

    def record_failure(self) -> None:
        self.last_error_at = timezone.now()
        self.save(update_fields=["last_error_at"])

    def record_refresh_request(self) -> None:
        self.refresh_requested_at = timezone.now()
        self.save(update_fields=["refresh_requested_at"])


class ExperimentExposures(ExperimentComputation[ExposuresSummary]):
    experiment = models.OneToOneField(
        Experiment,
        on_delete=models.CASCADE,
        related_name="exposures",
    )


class ExperimentResults(ExperimentComputation[ResultsSummary]):
    experiment = models.OneToOneField(
        Experiment,
        on_delete=models.CASCADE,
        related_name="results",
    )


class MetricAggregation(models.TextChoices):
    COUNT = "count", "Count"
    SUM = "sum", "Sum"
    MEAN = "mean", "Mean"
    OCCURRENCE = "occurrence", "Occurrence (event happened at least once)"


class MetricDirection(models.TextChoices):
    """A metric's inherent polarity — which way is "better"."""

    UP = "up", "Higher is better"
    DOWN = "down", "Lower is better"
    INFORMATIONAL = "informational", "Informational only"


class ExpectedDirection(models.TextChoices):
    """The guardrail direction expected of a metric within an experiment."""

    INCREASE = "increase", "Increase"
    DECREASE = "decrease", "Decrease"
    NOT_INCREASE = "not_increase", "Should not increase"
    NOT_DECREASE = "not_decrease", "Should not decrease"


class Metric(SoftDeleteExportableModel):
    environment = models.ForeignKey(
        Environment,
        on_delete=models.CASCADE,
        related_name="metrics",
    )
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    aggregation = models.CharField(
        max_length=20,
        choices=MetricAggregation.choices,
        default=MetricAggregation.MEAN,
    )
    direction = models.CharField(
        max_length=20,
        choices=MetricDirection.choices,
        default=MetricDirection.UP,
    )
    definition: models.JSONField[MetricDefinition, MetricDefinition] = (
        models.JSONField()
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class ExperimentMetric(models.Model):
    experiment = models.ForeignKey(
        Experiment,
        on_delete=models.CASCADE,
        related_name="experiment_metrics",
    )
    metric = models.ForeignKey(
        Metric,
        on_delete=models.CASCADE,
        related_name="experiment_metrics",
    )
    expected_direction = models.CharField(
        max_length=20,
        choices=ExpectedDirection.choices,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["experiment", "metric"],
                name="metric_attached_once_per_experiment",
            ),
        ]


class ExperimentationUsageDaily(models.Model):
    """Monthly tracked users, one UTC day per row, for product analytics.
    Rows exist only for days with exposures; ``experiment`` is null on the
    environment's own row."""

    day = models.DateField()
    organisation = models.ForeignKey(
        "organisations.Organisation",
        on_delete=models.CASCADE,
        related_name="+",
    )
    environment = models.ForeignKey(
        Environment,
        on_delete=models.CASCADE,
        related_name="+",
    )
    experiment = models.ForeignKey(
        Experiment,
        on_delete=models.CASCADE,
        related_name="+",
        null=True,
    )
    mtu_day = models.PositiveIntegerField()
    mtu_month_to_date = models.PositiveIntegerField()

    class Meta:
        # Postgres treats nulls as distinct, so one constraint over a nullable
        # experiment would let an environment's row repeat on the same day.
        constraints = [
            models.UniqueConstraint(
                fields=["environment", "day"],
                condition=Q(experiment__isnull=True),
                name="unique_environment_usage_per_day",
            ),
            models.UniqueConstraint(
                fields=["experiment", "day"],
                condition=Q(experiment__isnull=False),
                name="unique_experiment_usage_per_day",
            ),
        ]
