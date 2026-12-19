from rest_framework.exceptions import APIException, ValidationError

from custom_auth.constants import USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE
from custom_auth.types import SignupErrorInfo


def map_signup_error_to_reason(error: APIException) -> SignupErrorInfo:
    """Describe why a sign-up was rejected, for the `auth.signup.failed` event.

    Returns the reason and, for a validation error, the field it concerns.
    A validation error is described by its first field and that field's
    error code, e.g. `password` and `password_too_short`, so that no user
    input is logged."""
    if not isinstance(error, ValidationError):
        if str(error.detail) == USER_REGISTRATION_WITHOUT_INVITE_ERROR_MESSAGE:
            return SignupErrorInfo(reason="invite_required", field=None)
        return SignupErrorInfo(reason=str(error.default_code), field=None)

    if not (codes := error.get_codes()):
        return SignupErrorInfo(reason=str(error.default_code), field=None)

    field = None
    if isinstance(codes, dict):
        field, codes = next(iter(codes.items()))
    if isinstance(codes, list):
        codes = codes[0]

    return SignupErrorInfo(reason=str(codes), field=field)
