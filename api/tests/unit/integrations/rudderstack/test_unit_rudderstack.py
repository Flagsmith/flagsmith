import base64

import responses
from requests import PreparedRequest

from environments.identities.models import Identity
from environments.models import Environment
from evaluation.services import get_identity_feature_states
from features.models import Feature
from integrations.rudderstack.models import RudderstackConfiguration
from integrations.rudderstack.rudderstack import RudderstackWrapper


def _write_key_sent_with(request: PreparedRequest) -> str:
    # The Rudderstack library sends the key as the basic auth username.
    credentials = request.headers["Authorization"].removeprefix("Basic ")
    return base64.b64decode(credentials).decode().removesuffix(":")


@responses.activate
def test_rudderstack_identify_user__two_environments__each_sent_with_own_key_and_url() -> (
    None
):
    # Given two environments, each with its own Rudderstack key and URL
    first_config = RudderstackConfiguration(
        api_key="first-key", base_url="https://first.example.com"
    )
    second_config = RudderstackConfiguration(
        api_key="second-key", base_url="https://second.example.com"
    )
    responses.post("https://first.example.com/v1/batch", json={})
    responses.post("https://second.example.com/v1/batch", json={})

    # When each environment identifies a user
    RudderstackWrapper(first_config)._identify_user(
        {"user_id": "first-user", "traits": {}}
    )
    RudderstackWrapper(second_config)._identify_user(
        {"user_id": "second-user", "traits": {}}
    )

    # Then
    assert [
        (call.request.url, _write_key_sent_with(call.request))
        for call in responses.calls
    ] == [
        ("https://first.example.com/v1/batch", "first-key"),
        ("https://second.example.com/v1/batch", "second-key"),
    ]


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
