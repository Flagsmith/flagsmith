from typing import Any

import pytest
import requests
import responses
from pytest_django.fixtures import SettingsWrapper

from custom_auth.oauth.exceptions import GoogleError
from custom_auth.oauth.google import (
    NON_200_ERROR_MESSAGE,
    TOKEN_INFO_URL,
    USER_INFO_URL,
    get_user_info,
)

CLIENT_ID = "flagsmith-client-id.apps.googleusercontent.com"

# A userinfo response that would authenticate successfully on its own. The
# rejection tests pair it with a bad token so that a failure can only come from
# the audience/verification guards, never from an invalid profile.
VALID_USER_INFO = {
    "id": "test-id",
    "given_name": "testy",
    "family_name": "tester",
    "email": "testytester@example.com",
    "verified_email": True,
}


@pytest.fixture(autouse=True)
def google_oauth_client_id(settings: SettingsWrapper) -> None:
    settings.GOOGLE_OAUTH_CLIENT_ID = CLIENT_ID


@responses.activate
def test_get_user_info__valid_access_token__returns_user_data() -> None:
    # Given
    access_token = "access-token"
    responses.get(
        TOKEN_INFO_URL,
        match=[responses.matchers.query_param_matcher({"access_token": access_token})],
        json={"aud": CLIENT_ID},
    )
    responses.get(
        USER_INFO_URL,
        match=[
            responses.matchers.header_matcher(
                {"Authorization": f"Bearer {access_token}"}
            )
        ],
        json={
            "id": "test-id",
            "given_name": "testy",
            "family_name": "tester",
            "email": "testytester@example.com",
            "verified_email": True,
        },
    )

    # When
    user_info = get_user_info(access_token)

    # Then
    assert user_info == {
        "email": "testytester@example.com",
        "first_name": "testy",
        "last_name": "tester",
        "google_user_id": "test-id",
    }


@responses.activate
def test_get_user_info__client_id_not_configured__raises_google_error(
    settings: SettingsWrapper,
) -> None:
    # Given
    settings.GOOGLE_OAUTH_CLIENT_ID = ""
    responses.get(TOKEN_INFO_URL, json={"aud": CLIENT_ID})
    responses.get(USER_INFO_URL, json=VALID_USER_INFO)

    # When / Then
    with pytest.raises(GoogleError, match="Google login is not configured."):
        get_user_info("access-token")

    # Then: login is refused before any call to Google.
    assert len(responses.calls) == 0


@responses.activate
def test_get_user_info__google_api_unreachable__raises_google_error() -> None:
    # Given
    responses.get(TOKEN_INFO_URL, body=requests.ConnectionError())
    responses.get(USER_INFO_URL, json=VALID_USER_INFO)

    # When / Then
    with pytest.raises(GoogleError, match="Failed to communicate with the Google API."):
        get_user_info("access-token")


@pytest.mark.parametrize(
    "token_info_status, token_info_json, user_info_status, user_info_json, "
    "expected_message",
    [
        (
            400,
            {"error": "invalid_token"},
            200,
            VALID_USER_INFO,
            NON_200_ERROR_MESSAGE.format(400),
        ),
        (
            200,
            {"aud": "another-client-id"},
            200,
            VALID_USER_INFO,
            "Access token was not issued for this application.",
        ),
        (
            200,
            {"aud": CLIENT_ID},
            401,
            {},
            NON_200_ERROR_MESSAGE.format(401),
        ),
        (
            200,
            {"aud": CLIENT_ID},
            200,
            {**VALID_USER_INFO, "verified_email": False},
            "Google account email is not verified.",
        ),
    ],
    ids=[
        "invalid-token",
        "token-issued-to-another-client",
        "user-info-error",
        "email-not-verified",
    ],
)
@responses.activate
def test_get_user_info__untrusted_token__raises_google_error(
    token_info_status: int,
    token_info_json: dict[str, Any],
    user_info_status: int,
    user_info_json: dict[str, Any],
    expected_message: str,
) -> None:
    # Given
    responses.get(TOKEN_INFO_URL, status=token_info_status, json=token_info_json)
    responses.get(USER_INFO_URL, status=user_info_status, json=user_info_json)

    # When / Then
    with pytest.raises(GoogleError, match=expected_message):
        get_user_info("access-token")
