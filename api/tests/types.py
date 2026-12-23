from contextlib import AbstractContextManager
from datetime import datetime
from typing import Callable, Literal, Optional, Protocol

from django.db.models import QuerySet
from django_test_migrations.migrator import Migrator

from audit.models import AuditLog
from environments.identities.models import Identity
from environments.models import Environment
from environments.permissions.models import UserEnvironmentPermission
from features.models import Feature
from organisations.permissions.models import UserOrganisationPermission
from projects.models import UserProjectPermission
from segments.types import SegmentRule

_SegmentRulesModifier = Callable[[list[SegmentRule]], None]
InvalidSegmentRulesCase = tuple[_SegmentRulesModifier, dict[str, object]]

# TODO: these type aliases aren't strictly correct according to mypy
#  See here for more details: https://github.com/Flagsmith/flagsmith/issues/5140
WithProjectPermissionsCallable = Callable[
    [list[str] | None, int | None, bool], UserProjectPermission
]
WithOrganisationPermissionsCallable = Callable[
    [list[str], int | None], UserOrganisationPermission
]
WithEnvironmentPermissionsCallable = Callable[
    [list[str] | None, int | None, bool], UserEnvironmentPermission
]

AdminClientAuthType = Literal["user", "master_api_key"]

OrphanedOverrideCase = Literal[
    "valid",
    "identity_deleted",
    "identity_uuid_changed",
    "override_removed",
]


class GetEnvironmentFlagsResponseJSONCallable(Protocol):
    def __call__(self, num_expected_flags: int) -> dict: ...  # type: ignore[type-arg]


class GetIdentityFlagsResponseJSONCallable(Protocol):
    def __call__(  # type: ignore[no-untyped-def]
        self,
        num_expected_flags: int,
        identity_identifier: str = "test-identity",
        **traits,
    ) -> dict: ...  # type: ignore[type-arg]


class EnableFeaturesFixture(Protocol):
    def __call__(self, *feature_names: str) -> None: ...


class MigratorFactory(Protocol):
    def __call__(self, name: Optional[str] = None) -> Migrator: ...


class VariantAssignmentFixture(Protocol):
    def __call__(
        self,
        identities: "list[Identity]",
        feature_name: str,
    ) -> dict[str, str | None]: ...


class SetMultivariateAllocationsFixture(Protocol):
    def __call__(
        self,
        environment_api_key: str,
        feature_state_id: int,
        allocation_by_mv_option_id: dict[int, float],
    ) -> None: ...


class CreateSegmentOverrideFixture(Protocol):
    def __call__(
        self,
        environment_api_key: str,
        feature_id: int,
        segment_id: int,
        enabled: bool = True,
        priority: int | None = None,
    ) -> None: ...


class CreateChangeRequestSegmentOverrideFixture(Protocol):
    def __call__(
        self,
        environment: Environment,
        feature_id: int,
        segment_id: int,
        committed: bool = False,
        live_from: datetime | None = None,
    ) -> None: ...


class CaptureAuditLogsFixture(Protocol):
    def __call__(self) -> AbstractContextManager[QuerySet[AuditLog]]: ...


class PutIdentityOverrideFixture(Protocol):
    def __call__(
        self,
        feature: Feature,
        identifier: str,
        identity_uuid: str,
    ) -> str: ...


class PutIdentityFixture(Protocol):
    def __call__(
        self,
        feature: Feature | None,
        identifier: str,
        identity_uuid: str,
    ) -> None: ...
