from django.test import RequestFactory
from pytest_mock import MockerFixture

from app.views import index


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
