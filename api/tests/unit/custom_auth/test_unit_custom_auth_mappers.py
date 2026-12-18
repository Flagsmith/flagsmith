import pytest
from rest_framework.exceptions import (
    APIException,
    NotAuthenticated,
    PermissionDenied,
    ValidationError,
)

from custom_auth.constants import USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE
from custom_auth.mappers import map_signup_error_to_reason
from custom_auth.types import SignupErrorInfo


@pytest.mark.parametrize(
    "error, expected_error_info",
    [
        (
            PermissionDenied(USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE),
            SignupErrorInfo(reason="invite_required", field=None),
        ),
        (
            PermissionDenied("Signing up with this method is not allowed."),
            SignupErrorInfo(reason="permission_denied", field=None),
        ),
        (NotAuthenticated(), SignupErrorInfo(reason="not_authenticated", field=None)),
        (
            ValidationError(
                {"email": ["Enter a valid email address."]}, code="invalid"
            ),
            SignupErrorInfo(reason="invalid", field="email"),
        ),
        (
            ValidationError("Something went wrong.", code="custom"),
            SignupErrorInfo(reason="custom", field=None),
        ),
        (ValidationError([]), SignupErrorInfo(reason="invalid", field=None)),
        (ValidationError({}), SignupErrorInfo(reason="invalid", field=None)),
        (
            ValidationError({"email": []}),
            SignupErrorInfo(reason="invalid", field="email"),
        ),
    ],
)
def test_map_signup_error_to_reason__error__returns_reason_and_field(
    error: APIException,
    expected_error_info: SignupErrorInfo,
) -> None:
    # Given / When
    error_info = map_signup_error_to_reason(error)

    # Then
    assert error_info == expected_error_info
