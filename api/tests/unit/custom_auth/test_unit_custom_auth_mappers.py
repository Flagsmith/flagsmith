import pytest
from rest_framework.exceptions import (
    APIException,
    NotAuthenticated,
    PermissionDenied,
    ValidationError,
)

from custom_auth.constants import USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE
from custom_auth.mappers import map_signup_error_to_reason


@pytest.mark.parametrize(
    "error, expected_reason",
    [
        (
            PermissionDenied(USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE),
            ("invite_required", None),
        ),
        (
            PermissionDenied("Signing up with this method is not allowed."),
            ("permission_denied", None),
        ),
        (NotAuthenticated(), ("not_authenticated", None)),
        (
            ValidationError(
                {"email": ["Enter a valid email address."]}, code="invalid"
            ),
            ("invalid", "email"),
        ),
        (ValidationError("Something went wrong.", code="custom"), ("custom", None)),
    ],
)
def test_map_signup_error_to_reason__error__returns_reason_and_field(
    error: APIException,
    expected_reason: tuple[str, str | None],
) -> None:
    # Given / When
    reason = map_signup_error_to_reason(error)

    # Then
    assert reason == expected_reason
