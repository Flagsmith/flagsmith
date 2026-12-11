import pytest

from organisations.subscriptions.metadata import BaseSubscriptionMetadata


@pytest.mark.parametrize("no_limit_value", ["", " ", "unlimited", "Unlimited", None])
def test_subscription_metadata__limits_without_a_value__mean_no_limit(
    no_limit_value: str | None,
) -> None:
    # Given / When
    metadata = BaseSubscriptionMetadata(
        projects=no_limit_value,
        audit_log_visibility_days=no_limit_value,
        feature_history_visibility_days=no_limit_value,
    )

    # Then
    assert metadata.projects is None
    assert metadata.audit_log_visibility_days is None
    assert metadata.feature_history_visibility_days is None


def test_subscription_metadata__limits_given_as_strings__are_read_as_numbers() -> None:
    # Given / When
    metadata = BaseSubscriptionMetadata(
        projects="10",
        audit_log_visibility_days="14",
        feature_history_visibility_days="30",
    )

    # Then
    assert metadata.projects == 10
    assert metadata.audit_log_visibility_days == 14
    assert metadata.feature_history_visibility_days == 30


def test_subscription_metadata__limit_without_a_value__survives_addition() -> None:
    # Given
    plan_metadata = BaseSubscriptionMetadata(
        seats=5, audit_log_visibility_days="", projects=""
    )
    addon_metadata = BaseSubscriptionMetadata(
        seats=1, audit_log_visibility_days=14, projects=1
    )

    # When
    combined_metadata = plan_metadata + addon_metadata

    # Then
    assert combined_metadata.seats == 6
    assert combined_metadata.audit_log_visibility_days is None
    assert combined_metadata.projects is None
