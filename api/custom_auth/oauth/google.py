import requests
from django.conf import settings
from requests import RequestException
from rest_framework import status

from custom_auth.oauth.exceptions import GoogleError

USER_INFO_URL = "https://www.googleapis.com/oauth2/v1/userinfo?alt=json&"
TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo"
NON_200_ERROR_MESSAGE = "Google returned {} status code when getting an access token."


def get_user_info(access_token: str) -> dict[str, str]:
    client_id = settings.GOOGLE_OAUTH_CLIENT_ID
    if not client_id:
        raise GoogleError("Google login is not configured.")

    try:
        _verify_access_token(access_token, client_id)

        headers = {"Authorization": f"Bearer {access_token}"}
        response = requests.get(USER_INFO_URL, headers=headers)

        if response.status_code != status.HTTP_200_OK:
            raise GoogleError(NON_200_ERROR_MESSAGE.format(response.status_code))

        response_json = response.json()
        if not response_json.get("verified_email"):
            raise GoogleError("Google account email is not verified.")

        return {
            "email": response_json["email"],
            "first_name": response_json.get("given_name", ""),
            "last_name": response_json.get("family_name", ""),
            "google_user_id": response_json["id"],
        }
    except RequestException:
        raise GoogleError("Failed to communicate with the Google API.")


def _verify_access_token(access_token: str, client_id: str) -> None:
    # Ensure the token was issued to our own OAuth client. Google accepts any
    # valid access token at the userinfo endpoint regardless of which app it was
    # minted for, so without this check a token from any other application would
    # authenticate the user.
    response = requests.get(TOKEN_INFO_URL, params={"access_token": access_token})
    if response.status_code != status.HTTP_200_OK:
        raise GoogleError(NON_200_ERROR_MESSAGE.format(response.status_code))

    if response.json().get("aud") != client_id:
        raise GoogleError("Access token was not issued for this application.")
