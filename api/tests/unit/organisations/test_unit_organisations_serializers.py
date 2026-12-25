import pytest
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from organisations.models import (
    APILimitAccessBlock,
    Organisation,
    OrganisationBreachedGracePeriod,
)
from organisations.serializers import (
    OrganisationSerializerFull,
    UpdateSubscriptionSerializer,
)
from tests.types import EnableFeaturesFixture
from users.models import FFAdminUser


def test_organisation_serializer_full__create_with_targeting_key__persists_write_only(
    db: None,
) -> None:
    # Given
    serializer = OrganisationSerializerFull(
        data={"name": "Test Org", "targeting_key": "a" * 32}
    )

    # When
    serializer.is_valid(raise_exception=True)
    organisation = serializer.save()

    # Then
    assert organisation.targeting_key == "a" * 32
    assert "targeting_key" not in serializer.data


def test_organisation_serializer_full__update_targeting_key__ignored(
    organisation: Organisation,
) -> None:
    # Given
    organisation.targeting_key = "a" * 32
    organisation.save(update_fields=["targeting_key"])

    serializer = OrganisationSerializerFull(
        instance=organisation,
        data={"name": organisation.name, "targeting_key": "b" * 32},
    )

    # When
    serializer.is_valid(raise_exception=True)
    serializer.save()

    # Then
    organisation.refresh_from_db()
    assert organisation.targeting_key == "a" * 32


@pytest.mark.parametrize("api_usage_alerting_enabled", [True, False])
@pytest.mark.parametrize("has_breached_grace_period", [True, False])
def test_organisation_serializer_full__api_limit_state__returns_expected(
    organisation: Organisation,
    enable_features: EnableFeaturesFixture,
    settings: SettingsWrapper,
    api_usage_alerting_enabled: bool,
    has_breached_grace_period: bool,
) -> None:
    # Given
    settings.ENABLE_API_USAGE_ALERTING = api_usage_alerting_enabled
    enable_features("api_limiting_stop_serving_flags")
    organisation.stop_serving_flags = True
    organisation.save()
    if has_breached_grace_period:
        OrganisationBreachedGracePeriod.objects.create(organisation=organisation)
    organisation.refresh_from_db()

    # When
    data = OrganisationSerializerFull(instance=organisation).data

    # Then
    assert data["stop_serving_flags"] is True
    assert data["api_limit_restriction_enabled"] is api_usage_alerting_enabled
    assert data["api_limit_grace_period_used"] is (
        api_usage_alerting_enabled and has_breached_grace_period
    )
    assert data["overage_billing_eligible"] is False


@pytest.mark.parametrize("has_api_limit_access_block", [True, False])
def test_organisation_serializer_full__api_limit_access_blocked__returns_expected(
    organisation: Organisation,
    has_api_limit_access_block: bool,
) -> None:
    # Given
    if has_api_limit_access_block:
        APILimitAccessBlock.objects.create(organisation=organisation)
    organisation.refresh_from_db()

    # When
    data = OrganisationSerializerFull(instance=organisation).data

    # Then
    assert data["api_limit_access_blocked"] is has_api_limit_access_block


def test_organisation_serializer_full__update_api_limit_state__ignored(
    organisation: Organisation,
) -> None:
    # Given
    serializer = OrganisationSerializerFull(
        instance=organisation,
        data={
            "name": organisation.name,
            "stop_serving_flags": True,
            "api_limit_restriction_enabled": True,
            "api_limit_grace_period_used": True,
            "api_limit_access_blocked": True,
            "overage_billing_eligible": True,
        },
    )

    # When
    serializer.is_valid(raise_exception=True)

    # Then
    assert set(serializer.validated_data) == {"name"}


def test_update_subscription_serializer__create__updates_subscription(
    organisation: Organisation,
    admin_user: FFAdminUser,
    mocker: MockerFixture,
    settings: SettingsWrapper,
    log: StructuredLogCapture,
) -> None:
    # Given
    settings.ENABLE_CHARGEBEE = True
    subscription_data = {
        "subscription_id": "new-sub-id",
        "plan": "startup-v2",
        "max_seats": 10,
        "max_api_calls": 1000000,
        "customer_id": "cust-123",
        "payment_method": "CHARGEBEE",
    }
    mocker.patch(
        "organisations.serializers.get_subscription_data_from_hosted_page",
        return_value=subscription_data,
    )

    serializer = UpdateSubscriptionSerializer(
        data={"hosted_page_id": "hp-123"},
        context={
            "organisation": organisation.id,
            "request": mocker.Mock(user=admin_user),
        },
    )
    serializer.is_valid(raise_exception=True)

    # When
    result = serializer.save()

    # Then
    assert result == organisation
    organisation.subscription.refresh_from_db()
    assert organisation.subscription.subscription_id == "new-sub-id"
    assert organisation.subscription.plan == "startup-v2"
    assert log.events == [
        {
            "level": "info",
            "event": "checkout.completed",
            "organisation__id": organisation.id,
            "amplitude__user_id": str(admin_user.uuid),
            "subscription__plan": "startup-v2",
            "amplitude__group_properties__plan": "startup-v2",
        }
    ]
