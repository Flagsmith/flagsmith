import json
from datetime import timedelta
from unittest.mock import MagicMock

import openfeature.api as openfeature_api
import pytest
from django.utils import timezone
from djoser.signals import user_activated  # type: ignore[import-untyped]
from freezegun.api import FrozenDateTimeFactory
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from pytest_structlog import StructuredLogCapture

from custom_auth.signals import user_login_sso_completed
from users.auth_type import AuthType
from users.models import FFAdminUser

SIGNUP_ANONYMOUS_ID = "6f1c5d2e-3b4a-4c8d-9e0f-1a2b3c4d5e6f"


@pytest.fixture()
def mock_openfeature_client(mocker: MockerFixture) -> MagicMock:
    mock_client: MagicMock = mocker.MagicMock()
    mocker.patch(
        "custom_auth.signals.get_openfeature_client",
        return_value=mock_client,
    )
    return mock_client


def test_user_activated__signup_anonymous_id_stored__tracks_conversion(
    admin_user: FFAdminUser,
    mock_openfeature_client: MagicMock,
) -> None:
    # Given
    admin_user.onboarding_data = json.dumps(
        {"signup_anonymous_id": SIGNUP_ANONYMOUS_ID}
    )

    # When
    user_activated.send(sender=FFAdminUser, user=admin_user, request=None)

    # Then
    mock_openfeature_client.track.assert_called_once()
    call_args = mock_openfeature_client.track.call_args
    assert call_args.args == ("signup_activated",)
    assert call_args.kwargs["evaluation_context"].targeting_key == SIGNUP_ANONYMOUS_ID


@pytest.mark.parametrize(
    "onboarding_data",
    [None, json.dumps({"tasks": [{"name": "task-1"}]})],
)
def test_user_activated__no_signup_anonymous_id__does_not_track(
    admin_user: FFAdminUser,
    mock_openfeature_client: MagicMock,
    onboarding_data: str | None,
) -> None:
    # Given
    admin_user.onboarding_data = onboarding_data

    # When
    user_activated.send(sender=FFAdminUser, user=admin_user, request=None)

    # Then
    mock_openfeature_client.track.assert_not_called()


def test_user_activated__events_disabled__does_not_raise(
    admin_user: FFAdminUser,
    settings: SettingsWrapper,
    freezer: FrozenDateTimeFactory,
    log: StructuredLogCapture,
) -> None:
    # Given
    admin_user.date_joined = timezone.now()
    settings.FLAGSMITH_ON_FLAGSMITH_SERVER_OFFLINE_MODE = True
    openfeature_api.clear_providers()
    admin_user.onboarding_data = json.dumps(
        {"signup_anonymous_id": SIGNUP_ANONYMOUS_ID}
    )

    # When
    user_activated.send(sender=FFAdminUser, user=admin_user, request=None)

    # Then
    assert log.events == [
        {
            "level": "info",
            "event": "user.activated",
            "amplitude__user_id": str(admin_user.uuid),
            "auth_type": "EMAIL",
            "seconds_since_signup": 0,
        }
    ]


def test_user_activated__any_user__logs_activated_event(
    admin_user: FFAdminUser,
    mock_openfeature_client: MagicMock,
    freezer: FrozenDateTimeFactory,
    log: StructuredLogCapture,
) -> None:
    # Given
    admin_user.date_joined = timezone.now()
    freezer.tick(timedelta(minutes=5))

    # When
    user_activated.send(sender=FFAdminUser, user=admin_user, request=None)

    # Then
    assert log.events == [
        {
            "level": "info",
            "event": "user.activated",
            "amplitude__user_id": str(admin_user.uuid),
            "auth_type": "EMAIL",
            "seconds_since_signup": 300,
        }
    ]


def test_user_login_sso_completed__saml__logs_login_succeeded(
    admin_user: FFAdminUser,
    log: StructuredLogCapture,
) -> None:
    # Given / When
    user_login_sso_completed.send(
        sender=FFAdminUser, user=admin_user, auth_type=AuthType.SAML
    )

    # Then
    assert log.events == [
        {
            "level": "info",
            "event": "login.succeeded",
            "amplitude__user_id": str(admin_user.uuid),
            "auth_type": "SAML",
            "mfa_used": False,
        }
    ]
