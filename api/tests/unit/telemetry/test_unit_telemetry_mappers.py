import typing

import pytest
from rest_framework.exceptions import (
    APIException,
    NotAuthenticated,
    PermissionDenied,
    ValidationError,
)

from telemetry.mappers import (
    map_api_error_to_error_info,
    map_view_kwargs_to_telemetry_attributes,
)
from telemetry.types import ApiErrorInfo, ResolvedTelemetryAttributes


@pytest.mark.parametrize(
    "view_kwargs, expected_ids",
    [
        ({}, {}),
        ({"pk": "7"}, {}),
        # Routers capture strings, path converters ints
        ({"project_pk": "42"}, {"project__id": 42}),
        ({"organisation_pk": "7"}, {"organisation__id": 7}),
        ({"project_pk": 42, "feature_pk": 3}, {"project__id": 42, "feature__id": 3}),
        (
            {"environment_api_key": "key", "feature_pk": "3"},
            {"environment__key": "key", "feature__id": 3},
        ),
        (
            {"environment_key": "key", "feature_id": 3},
            {"environment__key": "key", "feature__id": 3},
        ),
        ({"project_pk": "not-an-id", "feature_pk": "3"}, {"feature__id": 3}),
        # Digits that `int` can't parse, e.g. captured by routers
        ({"organisation_pk": "²", "project_pk": "²", "feature_pk": "²"}, {}),
        ({"project_pk": None, "feature_pk": ""}, {}),
    ],
)
def test_map_view_kwargs_to_telemetry_attributes__view_kwargs__returns_expected_ids(
    view_kwargs: dict[str, typing.Any],
    expected_ids: ResolvedTelemetryAttributes,
) -> None:
    # Given / When
    # NOTE: Without database access, any query would fail the test
    ids = map_view_kwargs_to_telemetry_attributes(view_kwargs)

    # Then
    assert ids == expected_ids


@pytest.mark.parametrize(
    "error, expected_error_info",
    [
        (
            PermissionDenied("An invite is required.", code="invite_required"),
            ApiErrorInfo(reason="invite_required", field=None),
        ),
        (
            PermissionDenied("Signing up with this method is not allowed."),
            ApiErrorInfo(reason="permission_denied", field=None),
        ),
        (NotAuthenticated(), ApiErrorInfo(reason="not_authenticated", field=None)),
        (
            ValidationError(
                {"email": ["Enter a valid email address."]}, code="invalid"
            ),
            ApiErrorInfo(reason="invalid", field="email"),
        ),
        (
            ValidationError("Something went wrong.", code="custom"),
            ApiErrorInfo(reason="custom", field=None),
        ),
        (
            ValidationError(
                {"rules": [{}, {"conditions": [{"value": "Too long"}]}]}, code="nested"
            ),
            ApiErrorInfo(reason="nested", field="rules"),
        ),
        (
            ValidationError({"non_field_errors": ["Already exists."]}, code="unique"),
            ApiErrorInfo(reason="unique", field=None),
        ),
        (ValidationError([]), ApiErrorInfo(reason="invalid", field=None)),
        (ValidationError({}), ApiErrorInfo(reason="invalid", field=None)),
    ],
)
def test_map_api_error_to_error_info__error__returns_reason_and_field(
    error: APIException,
    expected_error_info: ApiErrorInfo,
) -> None:
    # Given / When
    error_info = map_api_error_to_error_info(error)

    # Then
    assert error_info == expected_error_info
