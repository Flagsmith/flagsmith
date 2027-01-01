from collections.abc import Iterator
from contextlib import contextmanager
from importlib import reload
from typing import Any

import pytest
from django.http import Http404
from django.template import loader
from django.test import Client, RequestFactory
from django.urls import clear_url_caches, reverse
from pytest_django.fixtures import SettingsWrapper
from pytest_mock import MockerFixture
from rest_framework import status

import app.urls as app_urls
from app.views import handler404, index


@contextmanager
def _override_serve_fe_assets(
    settings: SettingsWrapper,
    *,
    enabled: bool,
) -> Iterator[None]:
    original = settings.SERVE_FE_ASSETS
    settings.SERVE_FE_ASSETS = enabled
    reload(app_urls)
    clear_url_caches()
    try:
        yield
    finally:
        settings.SERVE_FE_ASSETS = original
        reload(app_urls)
        clear_url_caches()


@pytest.fixture()
def serve_fe_assets(
    settings: SettingsWrapper,
    mocker: MockerFixture,
) -> Iterator[None]:
    real_get_template = loader.get_template

    def _get_template(template_name: str, using: str | None = None) -> Any:
        if template_name == "webpack/index.html":
            return mocker.Mock(
                render=mocker.Mock(return_value="<html>dashboard</html>")
            )
        return real_get_template(template_name, using=using)

    mocker.patch("app.views.loader.get_template", side_effect=_get_template)
    with _override_serve_fe_assets(settings, enabled=True):
        yield


@pytest.fixture()
def disable_fe_assets(
    settings: SettingsWrapper,
) -> Iterator[None]:
    with _override_serve_fe_assets(settings, enabled=False):
        yield


def test_index__get_request__denies_framing(
    rf: RequestFactory,
    mocker: MockerFixture,
) -> None:
    # Given
    mocker.patch("app.views.loader.get_template")

    # When
    response = index(rf.get("/"))  # type: ignore[arg-type]  # view expects a DRF Request

    # Then
    assert response["Content-Security-Policy"] == "frame-ancestors 'none'"


@pytest.mark.parametrize(
    "method, path",
    [
        ("get", "/api"),
        ("get", "/api/"),
        ("get", "/api/v1/does-not-exist/"),
        ("get", "/api/v1/does-not-exist"),
        ("get", "/api/v1/version/"),
        ("get", "/api/v2/does-not-exist/"),
        ("get", "/api/__future__/does-not-exist/"),
        ("post", "/api/v1/does-not-exist/"),
    ],
)
def test_handler404__unknown_api_path_with_fe_assets__returns_json_404(
    client: Client,
    serve_fe_assets: None,
    method: str,
    path: str,
) -> None:
    # Given / When
    response = getattr(client, method)(path)

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response["Content-Type"] == "application/json"
    assert response.json() == {"detail": "Not found."}


def test_handler404__unknown_api_path_without_fe_assets__returns_json_404(
    client: Client,
    disable_fe_assets: None,
) -> None:
    # Given / When
    response = client.get("/api/v1/does-not-exist/")

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response["Content-Type"] == "application/json"
    assert response.json() == {"detail": "Not found."}


def test_handler404__unknown_oauth_path_with_fe_assets__returns_404(
    client: Client,
    serve_fe_assets: None,
) -> None:
    # Given / When
    response = client.get("/o/does-not-exist/")

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert b"dashboard" not in response.content


@pytest.mark.parametrize(
    "path, expected_location",
    [
        ("/api/v1/flags", "/api/v1/flags/"),
        ("/admin", "/admin/"),
    ],
)
def test_index__backend_route_missing_trailing_slash_with_fe_assets__redirects(
    client: Client,
    serve_fe_assets: None,
    path: str,
    expected_location: str,
) -> None:
    # Given / When
    response = client.get(path)

    # Then
    assert response.status_code == status.HTTP_301_MOVED_PERMANENTLY
    assert response["Location"] == expected_location


@pytest.mark.parametrize(
    "path",
    [
        "/",
        "/login",
        "/organisations",
        "/oauth/authorize",
        "/api-keys",
    ],
)
def test_index__spa_route_with_fe_assets__serves_dashboard_html(
    client: Client,
    serve_fe_assets: None,
    path: str,
) -> None:
    # Given / When
    response = client.get(path)

    # Then
    assert response.status_code == status.HTTP_200_OK
    assert response.content == b"<html>dashboard</html>"
    assert reverse("index") == "/"


def test_handler404__script_name_subpath_api_path__returns_json_404(
    rf: RequestFactory,
) -> None:
    # Given
    request = rf.get("/api/v1/does-not-exist/", SCRIPT_NAME="/flagsmith")

    # When
    response = handler404(request, Http404())

    # Then
    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response["Content-Type"] == "application/json"
    assert response.content == b'{"detail": "Not found."}'
