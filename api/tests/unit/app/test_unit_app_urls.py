from importlib import reload

import pytest
from django.urls import Resolver404, clear_url_caches, resolve, reverse
from pytest_django.fixtures import SettingsWrapper


def test_api_urls__task_processor_mode_enabled__remain_registered(
    settings: SettingsWrapper,
) -> None:
    # Given
    settings.TASK_PROCESSOR_MODE = True

    import app.urls

    reload(app.urls)
    clear_url_caches()

    # When
    url = reverse("api-v1:organisations:organisation-list")

    # Then
    assert url == "/api/v1/organisations/"


def test_task_processor_urls__any_request__expose_monitoring_but_not_the_api() -> None:
    # Given / When
    monitoring = resolve("/processor/monitoring/", urlconf="app.urls_task_processor")

    # Then
    assert monitoring.view_name == "task_processor.views.monitoring"
    with pytest.raises(Resolver404):
        resolve("/api/v1/organisations/", urlconf="app.urls_task_processor")
