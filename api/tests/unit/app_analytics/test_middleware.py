import sys

import pytest
from django.test import RequestFactory
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture

from app_analytics.middleware import APIUsageMiddleware
from app_analytics.models import Resource
from tests.types import EnableFeaturesFixture


@pytest.mark.parametrize(
    "path, resource_name",
    [
        ("/api/v1/flags", "flags"),
        ("/api/v1/traits", "traits"),
        ("/api/v1/identities", "identities"),
        ("/api/v1/environment-document", "environment-document"),
    ],
)
def test_api_usage_middleware__cache_enabled__tracks_request_via_cache(
    rf: RequestFactory,
    mocker: MockerFixture,
    path: str,
    resource_name: str,
    settings: SettingsWrapper,
) -> None:
    # Given
    environment_key = "test"
    headers = {"HTTP_X-Environment-Key": environment_key}
    request = rf.get(path, **headers)  # type: ignore[arg-type]
    settings.USE_CACHE_FOR_USAGE_DATA = True

    mocked_api_usage_cache = mocker.patch(
        "app_analytics.services.api_usage_cache", autospec=True
    )

    mocked_get_response = mocker.MagicMock()
    middleware = APIUsageMiddleware(mocked_get_response)

    # When
    middleware(request)

    # Then
    mocked_api_usage_cache.track_request.assert_called_once_with(
        resource=Resource.get_from_name(resource_name),
        host="testserver",
        environment_key=environment_key,
        labels={},
    )


@pytest.mark.parametrize(
    "optional_headers,expected_labels",
    [
        ({}, {}),
        (
            {
                "HTTP_Flagsmith-Application-Name": "web",
                "HTTP_Flagsmith-Application-Version": "1.0",
                "HTTP_Unrelated-Header": "value",
            },
            {
                "client_application_name": "web",
                "client_application_version": "1.0",
            },
        ),
    ],
)
@pytest.mark.parametrize(
    "path, resource_name",
    [
        ("/api/v1/flags", "flags"),
        ("/api/v1/traits", "traits"),
        ("/api/v1/identities", "identities"),
        ("/api/v1/environment-document", "environment-document"),
    ],
)
def test_api_usage_middleware__no_cache__calls_expected(
    rf: RequestFactory,
    mocker: MockerFixture,
    enable_features: EnableFeaturesFixture,
    path: str,
    resource_name: str,
    settings: SettingsWrapper,
    optional_headers: dict[str, str],
    expected_labels: dict[str, str],
) -> None:
    # Given
    enable_features("sdk_metrics_labels")
    environment_key = "test"
    headers = {"HTTP_X-Environment-Key": environment_key, **optional_headers}
    request = rf.get(path, **headers)  # type: ignore[arg-type]
    settings.USE_CACHE_FOR_USAGE_DATA = False

    mocked_track_request = mocker.patch("app_analytics.services.track_request")

    mocked_get_response = mocker.MagicMock()
    middleware = APIUsageMiddleware(mocked_get_response)

    # When
    middleware(request)

    # Then
    mocked_track_request.run_in_thread.assert_called_once_with(
        kwargs={
            "resource": Resource.get_from_name(resource_name),
            "environment_key": environment_key,
            "host": "testserver",
            "labels": expected_labels,
        }
    )


def test_api_usage_middleware__request_not_tracked__not_calls_expected(
    rf: RequestFactory, mocker: MockerFixture, settings: SettingsWrapper
) -> None:
    # Given
    environment_key = "test"
    headers = {"HTTP_X-Environment-Key": environment_key}
    path = "/api/v1/unknown"
    request = rf.get(path, **headers)  # type: ignore[arg-type]
    settings.USE_CACHE_FOR_USAGE_DATA = False

    mocked_track_request = mocker.patch("app_analytics.services.track_request")

    mocked_get_response = mocker.MagicMock()
    middleware = APIUsageMiddleware(mocked_get_response)

    # When
    middleware(request)

    # Then
    mocked_track_request.delay.assert_not_called()


@pytest.mark.parametrize(
    "edge_control_plane_installed, saas, expect_wired",
    [
        (True, False, True),
        (True, True, False),
        (False, False, False),
    ],
)
def test_api_usage_middleware__deployment_type__edge_proxy_request_verified_only_on_self_hosted_with_control_plane(
    mocker: MockerFixture,
    settings: SettingsWrapper,
    edge_control_plane_installed: bool,
    saas: bool,
    expect_wired: bool,
) -> None:
    # Given a deployment with/without the private edge_control_plane app
    settings.EDGE_CONTROL_PLANE_INSTALLED = edge_control_plane_installed
    mocker.patch("app_analytics.middleware.is_saas", return_value=saas)
    is_valid_edge_proxy_request = mocker.MagicMock()
    mocker.patch.dict(
        sys.modules,
        {
            "edge_control_plane": mocker.MagicMock(),
            "edge_control_plane.authentication": mocker.MagicMock(
                is_valid_edge_proxy_request=is_valid_edge_proxy_request
            ),
        },
    )

    # When
    middleware = APIUsageMiddleware(mocker.MagicMock())

    # Then the verifier is wired only where the proxy reports usage
    # itself: a non-SaaS deployment with the edge_control_plane app installed
    assert (
        middleware.is_valid_edge_proxy_request is is_valid_edge_proxy_request
    ) is expect_wired


@pytest.mark.parametrize(
    "is_verified_proxy_request, expected_track_calls",
    [(True, 0), (False, 1)],
)
def test_api_usage_middleware__edge_control_plane_installed__only_unverified_edge_proxy_request_tracked(
    rf: RequestFactory,
    mocker: MockerFixture,
    settings: SettingsWrapper,
    is_verified_proxy_request: bool,
    expected_track_calls: int,
) -> None:
    # Given a request bearing proxy headers the edge_control_plane app does or
    # does not verify
    headers = {"HTTP_X-Environment-Key": "test", "HTTP_X-Proxy-Key": "pk.key"}
    request = rf.get("/api/v1/environment-document", **headers)  # type: ignore[arg-type]
    settings.EDGE_CONTROL_PLANE_INSTALLED = False
    mocked_track_usage = mocker.patch(
        "app_analytics.middleware.track_usage_by_resource_host_and_environment"
    )
    is_valid_edge_proxy_request = mocker.MagicMock(
        return_value=is_verified_proxy_request
    )
    middleware = APIUsageMiddleware(mocker.MagicMock())
    middleware.is_valid_edge_proxy_request = is_valid_edge_proxy_request

    # When
    middleware(request)

    # Then only a verified proxy request is exempt — a spoofed header is not
    is_valid_edge_proxy_request.assert_called_once_with(request)
    assert mocked_track_usage.call_count == expected_track_calls


@pytest.mark.parametrize(
    "path",
    ["/api/v1/flags", "/api/v1/identities", "/api/v1/traits"],
)
def test_api_usage_middleware__verified_edge_proxy_request_for_other_resource__tracked(
    rf: RequestFactory,
    mocker: MockerFixture,
    path: str,
) -> None:
    # Given
    headers = {"HTTP_X-Environment-Key": "test", "HTTP_X-Proxy-Key": "pk.key"}
    request = rf.get(path, **headers)  # type: ignore[arg-type]
    mocked_track_usage = mocker.patch(
        "app_analytics.middleware.track_usage_by_resource_host_and_environment"
    )
    middleware = APIUsageMiddleware(mocker.MagicMock())
    middleware.is_valid_edge_proxy_request = mocker.MagicMock(return_value=True)

    # When
    middleware(request)

    # Then
    mocked_track_usage.assert_called_once()


def test_api_usage_middleware__edge_control_plane_not_installed__edge_proxy_request_tracked(
    rf: RequestFactory,
    mocker: MockerFixture,
    settings: SettingsWrapper,
) -> None:
    # Given a request bearing an X-Proxy-Key on a deployment with no
    # edge_control_plane app to verify it
    headers = {"HTTP_X-Environment-Key": "test", "HTTP_X-Proxy-Key": "pk.key"}
    request = rf.get("/api/v1/environment-document", **headers)  # type: ignore[arg-type]
    settings.EDGE_CONTROL_PLANE_INSTALLED = False
    mocked_track_usage = mocker.patch(
        "app_analytics.middleware.track_usage_by_resource_host_and_environment"
    )

    # When
    middleware = APIUsageMiddleware(mocker.MagicMock())
    middleware(request)

    # Then
    mocked_track_usage.assert_called_once()
