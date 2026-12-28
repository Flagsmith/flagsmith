import structlog
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from telemetry.mappers import map_api_error_to_error_info

logger = structlog.get_logger("setup")


# Logs creates rejected by a validation or permission error. This is not a docstring
# because the API docs would show one as the description of every viewset using it.
class LogCreateFailureMixin(APIView):
    action: str
    resource_type: str
    create_actions: tuple[str, ...] = ("create",)

    def handle_exception(self, exc: Exception) -> Response:
        if self.action in self.create_actions and isinstance(
            exc, (PermissionDenied, ValidationError)
        ):
            error_info = map_api_error_to_error_info(exc)
            self.log_create_failed(error_info.reason, error_info.field)
        return super().handle_exception(exc)

    def log_create_failed(self, reason: str, field: str | None = None) -> None:
        logger.info(
            "resource.create_failed",
            resource__type=self.resource_type,
            reason=reason,
            field=field,
        )
