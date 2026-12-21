from pytest_mock import MockerFixture

from environments.identities.models import Identity
from environments.models import Environment
from evaluation.services import get_identity_feature_states
from features.models import Feature
from integrations.rudderstack.models import RudderstackConfiguration
from integrations.rudderstack.rudderstack import RudderstackWrapper


def test_rudderstack_wrapper__two_configs__initialises_a_client_for_each() -> None:
    # Given
    first_config = RudderstackConfiguration(
        api_key="first-key", base_url="https://first.example.com"
    )
    second_config = RudderstackConfiguration(
        api_key="second-key", base_url="https://second.example.com"
    )

    # When
    first_wrapper = RudderstackWrapper(first_config)
    second_wrapper = RudderstackWrapper(second_config)

    # Then
    assert first_wrapper.analytics.write_key == "first-key"
    assert first_wrapper.analytics.host == "https://first.example.com"
    assert second_wrapper.analytics.write_key == "second-key"
    assert second_wrapper.analytics.host == "https://second.example.com"


def test_rudderstack_identify_user__valid_user_data__calls_client_identify(
    mocker: MockerFixture,
) -> None:
    # Given
    config = RudderstackConfiguration(
        api_key="key", base_url="https://rudderstack.example.com"
    )
    rudderstack_wrapper = RudderstackWrapper(config)
    mocked_identify = mocker.patch.object(rudderstack_wrapper.analytics, "identify")

    # When
    rudderstack_wrapper._identify_user({"user_id": "user", "traits": {"flag": True}})

    # Then
    mocked_identify.assert_called_once_with(user_id="user", traits={"flag": True})


def test_rudderstack_generate_user_data__valid_identity__returns_expected_data(  # type: ignore[no-untyped-def]
    environment: Environment,
    feature: Feature,
):
    # Given
    rudderstack_config = RudderstackConfiguration(
        api_key="123key", base_url="https://api.rudderstack.com/"
    )
    rudderstack_wrapper = RudderstackWrapper(rudderstack_config)
    identity = Identity.objects.create(identifier="user123", environment=environment)
    feature_states = get_identity_feature_states(identity)

    # When
    user_data = rudderstack_wrapper.generate_user_data(
        identity=identity, feature_states=feature_states
    )

    # Then
    assert user_data == {
        "user_id": identity.identifier,
        "traits": {feature.name: False},
    }
