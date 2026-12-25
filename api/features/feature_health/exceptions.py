from rest_framework import status

from core.exceptions import APIError
from core.types import APIErrorDetail
from features.feature_health.types import FeatureHealthPayloadErrorDetail


class FeatureHealthWebhookPayloadInvalidDetail(APIErrorDetail):
    """The body served where a feature health provider payload fails validation."""

    errors: list[FeatureHealthPayloadErrorDetail]


class FeatureHealthWebhookPayloadInvalidError(APIError):
    """Raised where a feature health provider payload fails validation."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "invalid_payload"
    default_detail = "Invalid feature health webhook payload."

    def __init__(self, errors: list[FeatureHealthPayloadErrorDetail]) -> None:
        super().__init__()
        detail: FeatureHealthWebhookPayloadInvalidDetail = {
            "code": self.default_code,
            "message": self.default_detail,
            "errors": errors,
        }
        self.detail = detail  # type: ignore[assignment]


class FeatureHealthEventsNotCreatedError(APIError):
    """Raised where a valid feature health provider payload yields no events,
    e.g. because none of its features exist in the provider's project."""

    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "no_events_created"
    default_detail = "No feature health events were created."
