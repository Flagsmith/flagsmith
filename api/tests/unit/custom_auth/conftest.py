from typing import Any, Callable

import pytest
from pytest_structlog import StructuredLogCapture

from organisations.invites.models import InviteLink
from organisations.models import Organisation

AUTH_EVENTS = {
    "user.signed_up",
    "signup.failed",
    "login.succeeded",
    "login.failed",
}

AuthEventsGetter = Callable[[], list[dict[str, Any]]]


@pytest.fixture()
def invite_link(organisation: Organisation) -> InviteLink:
    return InviteLink.objects.create(organisation=organisation)  # type: ignore[no-any-return]


@pytest.fixture()
def auth_events(log: StructuredLogCapture) -> AuthEventsGetter:
    """Return a getter for the `auth` events logged so far, leaving out
    the request context (`http__*`) that is bound to every event."""

    def get_auth_events() -> list[dict[str, Any]]:
        return [
            {key: value for key, value in event.items() if not key.startswith("http__")}
            for event in log.events
            if event["event"] in AUTH_EVENTS
        ]

    return get_auth_events
