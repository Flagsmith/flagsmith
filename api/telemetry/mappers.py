import typing

from rest_framework.exceptions import APIException
from rest_framework.settings import api_settings

from telemetry.types import ApiErrorInfo, ResolvedTelemetryAttributes


def map_view_kwargs_to_telemetry_attributes(
    view_kwargs: dict[str, typing.Any],
) -> ResolvedTelemetryAttributes:
    """Map the URL kwargs of a view to the IDs of the entities it acts on."""
    ids: ResolvedTelemetryAttributes = {}
    if str(organisation_pk := view_kwargs.get("organisation_pk", "")).isdecimal():
        ids["organisation__id"] = int(organisation_pk)
    if str(project_pk := view_kwargs.get("project_pk", "")).isdecimal():
        ids["project__id"] = int(project_pk)
    feature_pk = view_kwargs.get("feature_pk", view_kwargs.get("feature_id", ""))
    if str(feature_pk).isdecimal():
        ids["feature__id"] = int(feature_pk)
    if environment_api_key := view_kwargs.get(
        "environment_api_key", view_kwargs.get("environment_key")
    ):
        ids["environment__key"] = environment_api_key
    return ids


def map_api_error_to_error_info(error: APIException) -> ApiErrorInfo:
    """Describe why a request was rejected, without logging any user input.

    Returns the reason and, for a validation error, the field it concerns.
    A validation error is described by its first field and that field's
    error code, e.g. `password` and `password_too_short`."""
    if not (codes := error.get_codes()):
        return ApiErrorInfo(reason=str(error.default_code), field=None)

    field = None
    if isinstance(codes, dict):
        field, codes = next(iter(codes.items()))
        if field == api_settings.NON_FIELD_ERRORS_KEY:
            field = None
    while isinstance(codes, (dict, list)):
        nested_codes = codes.values() if isinstance(codes, dict) else codes
        codes = next(filter(None, nested_codes), str(error.default_code))

    return ApiErrorInfo(reason=str(codes), field=field)
