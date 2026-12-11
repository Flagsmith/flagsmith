from dataclasses import dataclass
from enum import Enum


class OrphanedIdentityOverrideReason(Enum):
    """
    Why an `environments_v2` identity override no longer reflects its identity.
    """

    # No identity document exists for the identifier any more.
    IDENTITY_DELETED = "identity_deleted"
    # The identifier resolves to a different identity than the override names.
    IDENTITY_UUID_CHANGED = "identity_uuid_changed"
    # The identity is the same one, but no longer overrides this feature.
    OVERRIDE_REMOVED = "override_removed"


@dataclass(frozen=True)
class OrphanedIdentityOverride:
    document_key: str
    identifier: str
    identity_uuid: str
    featurestate_uuid: str
    feature_id: int
    feature_name: str
    reason: OrphanedIdentityOverrideReason
