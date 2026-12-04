from typing import Callable

from common.core.utils import is_saas
from django.conf import settings
from django.http import HttpRequest, HttpResponse

from app_analytics.mappers import map_request_to_labels
from app_analytics.models import Resource
from app_analytics.services import track_usage_by_resource_host_and_environment

from .track import (
    get_resource_from_uri,
    track_request_googleanalytics_async,
)


class GoogleAnalyticsMiddleware:
    def __init__(self, get_response):  # type: ignore[no-untyped-def]
        self.get_response = get_response

    def __call__(self, request):  # type: ignore[no-untyped-def]
        # for each API request, trigger a call to Google Analytics to track the request
        track_request_googleanalytics_async(request)

        response = self.get_response(request)

        return response


class APIUsageMiddleware:
    def __init__(
        self,
        get_response: Callable[[HttpRequest], HttpResponse],
    ) -> None:
        self.get_response = get_response
        # The Edge Proxy reports its own usage. Only skip requests the
        # edge_control_plane app verifies by their X-Proxy-Key; otherwise any
        # client could add the header to avoid being counted.
        self.is_valid_edge_proxy_request: Callable[[HttpRequest], bool] = lambda _: (
            False
        )
        if settings.EDGE_CONTROL_PLANE_INSTALLED and not is_saas():
            from edge_control_plane.authentication import (
                is_valid_edge_proxy_request,
            )

            self.is_valid_edge_proxy_request = is_valid_edge_proxy_request

    def __call__(self, request: HttpRequest) -> HttpResponse:
        if environment_key := request.headers.get("X-Environment-Key"):
            resource = get_resource_from_uri(request.path)
            # The environment document is the only resource the proxy fetches.
            is_edge_proxy_fetch = (
                resource == Resource.ENVIRONMENT_DOCUMENT
                and self.is_valid_edge_proxy_request(request)
            )
            if not is_edge_proxy_fetch:
                track_usage_by_resource_host_and_environment(
                    resource=resource,
                    host=request.get_host(),
                    environment_key=environment_key,
                    labels=map_request_to_labels(request),
                )

        response = self.get_response(request)

        return response
