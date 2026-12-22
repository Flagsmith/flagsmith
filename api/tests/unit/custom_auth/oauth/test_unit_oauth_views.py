from typing import Any
from unittest import mock

import pytest
from django.db.models import Model
from django.test import override_settings
from django.urls import reverse
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture
from rest_framework import status
from rest_framework.test import APIClient

from custom_auth.oauth.exceptions import GithubError, GoogleError
from organisations.invites.models import Invite
from organisations.models import Organisation
from users.models import FFAdminUser, SignUpType


@mock.patch("custom_auth.oauth.serializers.get_user_info")
@override_settings(ALLOW_REGISTRATION_WITHOUT_INVITE=False)
def test_google_oauth_login__no_invite_and_registration_disabled__returns_403(  # type: ignore[no-untyped-def]
    mock_get_user_info, db
):
    # Given
    url = reverse("api-v1:custom_auth:oauth:google-oauth-login")
    client = APIClient()

    email = "test@example.com"
    mock_get_user_info.return_value = {"email": email}

    # When
    response = client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


@mock.patch("custom_auth.oauth.serializers.GithubUser")
@override_settings(ALLOW_REGISTRATION_WITHOUT_INVITE=False)
def test_github_oauth_login__no_invite_and_registration_disabled__returns_403(  # type: ignore[no-untyped-def]
    MockGithubUser, db
):
    # Given
    url = reverse("api-v1:custom_auth:oauth:github-oauth-login")
    client = APIClient()

    email = "test@example.com"
    mock_github_user = mock.MagicMock()
    MockGithubUser.return_value = mock_github_user
    mock_github_user.get_user_info.return_value = {"email": email}

    # When
    response = client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN


@mock.patch("custom_auth.oauth.serializers.get_user_info")
@override_settings(ALLOW_REGISTRATION_WITHOUT_INVITE=False)
def test_google_oauth_login__invite_exists_and_registration_disabled__returns_200(  # type: ignore[no-untyped-def]
    mock_get_user_info, db
):
    # Given
    url = reverse("api-v1:custom_auth:oauth:google-oauth-login")
    client = APIClient()

    email = "test@example.com"
    mock_get_user_info.return_value = {"email": email}
    organisation = Organisation.objects.create(name="Test Org")
    Invite.objects.create(organisation=organisation, email=email)

    # When
    response = client.post(
        url,
        data={
            "access_token": "some-token",
            "sign_up_type": SignUpType.INVITE_EMAIL.value,
        },
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["is_new_user"] is True


@mock.patch("custom_auth.oauth.serializers.GithubUser")
@override_settings(ALLOW_REGISTRATION_WITHOUT_INVITE=False)
def test_github_oauth_login__invite_exists_and_registration_disabled__returns_200(  # type: ignore[no-untyped-def]
    MockGithubUser, db
):
    # Given
    url = reverse("api-v1:custom_auth:oauth:github-oauth-login")
    client = APIClient()

    email = "test@example.com"
    mock_github_user = mock.MagicMock()
    MockGithubUser.return_value = mock_github_user
    mock_github_user.get_user_info.return_value = {"email": email}
    organisation = Organisation.objects.create(name="Test Org")
    Invite.objects.create(organisation=organisation, email=email)

    # When
    response = client.post(
        url,
        data={
            "access_token": "some-token",
            "sign_up_type": SignUpType.INVITE_EMAIL.value,
        },
    )

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.json()["is_new_user"] is True


@mock.patch("custom_auth.oauth.serializers.get_user_info")
@override_settings(ALLOW_OAUTH_REGISTRATION_WITHOUT_INVITE=False)
def test_google_oauth_login__existing_user_and_registration_disabled__returns_200(  # type: ignore[no-untyped-def]
    mock_get_user_info, db, django_user_model
):
    # Given
    url = reverse("api-v1:custom_auth:oauth:google-oauth-login")
    client = APIClient()

    email = "test@example.com"
    mock_get_user_info.return_value = {
        "email": email,
        "first_name": "John",
        "last_name": "Smith",
        "google_user_id": "abc123",
    }
    django_user_model.objects.create(email=email)

    # When
    response = client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert "key" in response.json()
    assert response.json()["is_new_user"] is False


@mock.patch("custom_auth.oauth.serializers.GithubUser")
@override_settings(ALLOW_OAUTH_REGISTRATION_WITHOUT_INVITE=False)
def test_github_oauth_login__existing_user_and_registration_disabled__returns_200(  # type: ignore[no-untyped-def]
    MockGithubUser, db, django_user_model
):
    # Given
    url = reverse("api-v1:custom_auth:oauth:github-oauth-login")
    client = APIClient()

    email = "test@example.com"
    mock_github_user = mock.MagicMock()
    MockGithubUser.return_value = mock_github_user
    mock_github_user.get_user_info.return_value = {
        "email": email,
        "first_name": "John",
        "last_name": "Smith",
        "github_user_id": "abc123",
    }
    django_user_model.objects.create(email=email)

    # When
    response = client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert "key" in response.json()
    assert response.json()["is_new_user"] is False


def test_google_oauth_login__case_insensitive_email__updates_existing_user(
    db: None,
    django_user_model: type[Model],
    mocker: MockerFixture,
    api_client: APIClient,
) -> None:
    # Given
    email_lower = "test@example.com"
    email_upper = email_lower.upper()
    google_user_id = "abc123"

    django_user_model.objects.create(email=email_lower)  # type: ignore[attr-defined]

    mocker.patch(
        "custom_auth.oauth.serializers.get_user_info",
        return_value={
            "email": email_upper,
            "first_name": "John",
            "last_name": "Smith",
            "google_user_id": google_user_id,
        },
    )

    url = reverse("api-v1:custom_auth:oauth:google-oauth-login")

    # When
    response = api_client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_200_OK

    qs = django_user_model.objects.filter(email__iexact=email_lower)  # type: ignore[attr-defined]
    assert qs.count() == 1

    user = qs.first()
    assert user.email == email_lower
    assert user.google_user_id == google_user_id


def test_github_oauth_login__case_insensitive_email__updates_existing_user(
    db: None,
    django_user_model: type[Model],
    mocker: MockerFixture,
    api_client: APIClient,
) -> None:
    # Given
    email_lower = "test@example.com"
    email_upper = email_lower.upper()
    github_user_id = "abc123"

    django_user_model.objects.create(email=email_lower)  # type: ignore[attr-defined]

    mock_github_user = mock.MagicMock()
    mocker.patch(
        "custom_auth.oauth.serializers.GithubUser", return_value=mock_github_user
    )
    mock_github_user.get_user_info.return_value = {
        "email": email_upper,
        "first_name": "John",
        "last_name": "Smith",
        "github_user_id": github_user_id,
    }

    url = reverse("api-v1:custom_auth:oauth:github-oauth-login")

    # When
    response = api_client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_200_OK

    qs = django_user_model.objects.filter(email__iexact=email_lower)  # type: ignore[attr-defined]
    assert qs.count() == 1

    user = qs.first()
    assert user.email == email_lower
    assert user.github_user_id == github_user_id


def test_oauth_login__duplicate_accounts__authenticates_correct_oauth_user(
    db: None,
    django_user_model: type[Model],
    api_client: APIClient,
    mocker: MockerFixture,
) -> None:
    """
    Specific test to verify the correct behaviour for users affected by
    https://github.com/Flagsmith/flagsmith/issues/4185.
    """

    # Given
    email_lower = "test@example.com"
    email_upper = email_lower.upper()

    github_user = django_user_model.objects.create(  # type: ignore[attr-defined]
        email=email_lower, github_user_id="abc123"
    )
    google_user = django_user_model.objects.create(  # type: ignore[attr-defined]
        email=email_upper, google_user_id="abc123"
    )

    mock_github_user = mock.MagicMock()
    mocker.patch(
        "custom_auth.oauth.serializers.GithubUser", return_value=mock_github_user
    )
    mock_github_user.get_user_info.return_value = {
        "email": email_lower,
        "first_name": "John",
        "last_name": "Smith",
        "github_user_id": github_user.github_user_id,
    }

    mocker.patch(
        "custom_auth.oauth.serializers.get_user_info",
        return_value={
            "email": email_upper,
            "first_name": "John",
            "last_name": "Smith",
            "google_user_id": google_user.google_user_id,
        },
    )

    github_auth_url = reverse("api-v1:custom_auth:oauth:github-oauth-login")
    google_auth_url = reverse("api-v1:custom_auth:oauth:google-oauth-login")

    # When
    auth_with_github_response = api_client.post(
        github_auth_url, data={"access_token": "some-token"}
    )
    auth_with_google_response = api_client.post(
        google_auth_url, data={"access_token": "some-token"}
    )

    # Then
    github_auth_key = auth_with_github_response.json().get("key")
    assert github_auth_key == github_user.auth_token.key

    google_auth_key = auth_with_google_response.json().get("key")
    assert google_auth_key == google_user.auth_token.key


@mock.patch("custom_auth.oauth.serializers.get_user_info")
@override_settings(COOKIE_AUTH_ENABLED=True)
def test_google_oauth_login__cookie_auth_enabled__returns_jwt_cookie(
    mock_get_user_info: mock.Mock,
    db: None,
    django_user_model: type[Any],
    api_client: APIClient,
) -> None:
    # Given
    email = "test@example.com"
    google_user_id = "abc123"

    django_user_model.objects.create(email=email)
    mock_get_user_info.return_value = {
        "email": email,
        "first_name": "John",
        "last_name": "Smith",
        "google_user_id": google_user_id,
    }

    url = reverse("api-v1:custom_auth:oauth:google-oauth-login")

    # When
    response = api_client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert response.cookies["jwt"]["httponly"] is True
    assert not response.data


@override_settings(COOKIE_AUTH_ENABLED=True)
def test_github_oauth_login__cookie_auth_enabled__returns_jwt_cookie(
    db: None,
    django_user_model: type[Any],
    api_client: APIClient,
    mocker: MockerFixture,
) -> None:
    # Given
    email = "test@example.com"
    github_user_id = "abc123"

    django_user_model.objects.create(email=email)

    mock_github_user = mock.MagicMock()
    mocker.patch(
        "custom_auth.oauth.serializers.GithubUser", return_value=mock_github_user
    )
    mock_github_user.get_user_info.return_value = {
        "email": email,
        "first_name": "John",
        "last_name": "Smith",
        "github_user_id": github_user_id,
    }

    url = reverse("api-v1:custom_auth:oauth:github-oauth-login")

    # When
    response = api_client.post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_204_NO_CONTENT
    assert response.cookies["jwt"]["httponly"] is True
    assert not response.data


@pytest.fixture()
def oauth_user_info(mocker: MockerFixture) -> dict[str, str]:
    user_info = {"email": "oauth-user@example.com", "first_name": "OAuth"}
    mocker.patch(
        "custom_auth.oauth.serializers.get_user_info",
        side_effect=lambda *args: dict(user_info),
    )
    mocker.patch(
        "custom_auth.oauth.serializers.GithubUser"
    ).return_value.get_user_info.side_effect = lambda: dict(user_info)
    return user_info


@pytest.mark.parametrize(
    "provider, auth_type",
    [
        pytest.param("google", "GOOGLE", id="google"),
        pytest.param("github", "GITHUB", id="github"),
    ],
)
def test_oauth_login__new_user__logs_signed_up(
    db: None,
    oauth_user_info: dict[str, str],
    log: StructuredLogCapture,
    provider: str,
    auth_type: str,
) -> None:
    # Given
    url = reverse(f"api-v1:custom_auth:oauth:{provider}-oauth-login")

    # When
    response = APIClient().post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    user = FFAdminUser.objects.get(email=oauth_user_info["email"])
    assert log.events == [
        {
            "level": "info",
            "event": "user.signed_up",
            "http__request__method": "POST",
            "http__route": f"/api/v1/auth/oauth/{provider}/",
            "amplitude__user_id": str(user.uuid),
            "auth_type": auth_type,
            "sign_up_type": None,
            "email_verification_required": False,
        }
    ]


@pytest.mark.parametrize(
    "provider, auth_type",
    [
        pytest.param("google", "GOOGLE", id="google"),
        pytest.param("github", "GITHUB", id="github"),
    ],
)
def test_oauth_login__existing_user__logs_login_succeeded(
    db: None,
    oauth_user_info: dict[str, str],
    log: StructuredLogCapture,
    provider: str,
    auth_type: str,
) -> None:
    # Given
    user = FFAdminUser.objects.create(
        email=oauth_user_info["email"], **{f"{provider}_user_id": "12345"}
    )
    url = reverse(f"api-v1:custom_auth:oauth:{provider}-oauth-login")

    # When
    response = APIClient().post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert log.events == [
        {
            "level": "info",
            "event": "login.succeeded",
            "http__request__method": "POST",
            "http__route": f"/api/v1/auth/oauth/{provider}/",
            "amplitude__user_id": str(user.uuid),
            "auth_type": auth_type,
            "mfa_used": False,
        }
    ]


@pytest.mark.parametrize(
    "provider, auth_type",
    [
        pytest.param("google", "GOOGLE", id="google"),
        pytest.param("github", "GITHUB", id="github"),
    ],
)
@override_settings(ALLOW_REGISTRATION_WITHOUT_INVITE=False)
def test_oauth_login__no_invite_and_registration_disabled__logs_signup_failed(
    db: None,
    oauth_user_info: dict[str, str],
    log: StructuredLogCapture,
    provider: str,
    auth_type: str,
) -> None:
    # Given
    url = reverse(f"api-v1:custom_auth:oauth:{provider}-oauth-login")

    # When
    response = APIClient().post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert log.events == [
        {
            "level": "info",
            "event": "signup.failed",
            "http__request__method": "POST",
            "http__route": f"/api/v1/auth/oauth/{provider}/",
            "auth_type": auth_type,
            "reason": "invite_required",
            "field": None,
        }
    ]


@pytest.mark.parametrize(
    "provider, auth_type, error",
    [
        pytest.param("google", "GOOGLE", GoogleError, id="google"),
        pytest.param("github", "GITHUB", GithubError, id="github"),
    ],
)
def test_oauth_login__provider_error__logs_login_failed(
    db: None,
    mocker: MockerFixture,
    log: StructuredLogCapture,
    provider: str,
    auth_type: str,
    error: type[Exception],
) -> None:
    # Given
    mocker.patch(
        "custom_auth.oauth.serializers.get_user_info", side_effect=error("boom")
    )
    mocker.patch("custom_auth.oauth.serializers.GithubUser", side_effect=error("boom"))
    url = reverse(f"api-v1:custom_auth:oauth:{provider}-oauth-login")

    # When
    response = APIClient().post(url, data={"access_token": "some-token"})

    # Then
    assert response.status_code == status.HTTP_502_BAD_GATEWAY
    assert log.events == [
        {
            "level": "warning",
            "event": "login.failed",
            "http__request__method": "POST",
            "http__route": f"/api/v1/auth/oauth/{provider}/",
            "auth_type": auth_type,
            "reason": "oauth_provider_error",
            "error__message": "boom",
        }
    ]
