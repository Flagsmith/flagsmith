from collections.abc import Generator

import pytest
from django.conf import settings
from django.core.cache import caches
from opentelemetry import baggage
from opentelemetry import context as otel_context


@pytest.fixture()
def mcp_baggage() -> Generator[None, None, None]:
    ctx = baggage.set_baggage("flagsmith.client.name", "flagsmith-mcp")
    token = otel_context.attach(ctx)
    yield
    otel_context.detach(token)


@pytest.fixture()
def engagement_cache() -> Generator[None, None, None]:
    caches[settings.ENGAGEMENT_CACHE_NAME].clear()
    yield
    caches[settings.ENGAGEMENT_CACHE_NAME].clear()
