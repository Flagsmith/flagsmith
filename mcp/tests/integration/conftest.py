import asyncio
from collections.abc import AsyncIterator
from contextlib import AbstractAsyncContextManager, asynccontextmanager
from importlib import resources
from typing import Callable

import httpx
import openapi_pydantic as openapi
import pytest
from fastmcp import Client, FastMCP
from fastmcp.client.transports import FastMCPTransport
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import (
    InMemorySpanExporter,
)
from pyfakefs.fake_filesystem import FakeFilesystem
from starlette.middleware import Middleware

from flagsmith_mcp import config, constants
from flagsmith_mcp import server as server_module
from flagsmith_mcp.middleware import ClientInfoSessionMiddleware, RootRouterMiddleware
from flagsmith_mcp.telemetry import ClientInfoSpanProcessor

HTTPClientFactoryFixture = Callable[
    [FastMCP], AbstractAsyncContextManager[httpx.AsyncClient]
]


@pytest.fixture(scope="session")
def span_exporter() -> InMemorySpanExporter:
    # The global tracer provider can only be set once per process, hence
    # the session scope.
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    provider.add_span_processor(ClientInfoSpanProcessor())
    trace.set_tracer_provider(provider)
    return exporter


@pytest.fixture
def finished_spans(span_exporter: InMemorySpanExporter) -> InMemorySpanExporter:
    span_exporter.clear()
    return span_exporter


@pytest.fixture
def openapi_spec() -> openapi.OpenAPI:
    ok = openapi.Response(description="OK")
    return openapi.OpenAPI(
        info=openapi.Info(title="Flagsmith API", version="1.0.0"),
        paths={
            "/environments/": openapi.PathItem(
                get=openapi.Operation(
                    operationId="list_environments", tags=["mcp"], responses={"200": ok}
                ),
            ),
            "/environments/{id}/": openapi.PathItem(
                delete=openapi.Operation(
                    operationId="delete_environment",
                    tags=["mcp"],
                    responses={"200": ok},
                ),
            ),
            "/internal/": openapi.PathItem(
                get=openapi.Operation(
                    operationId="internal_only", responses={"200": ok}
                ),
            ),
        },
    )


@pytest.fixture(autouse=True)
def openapi_spec_mock(
    fs: FakeFilesystem,
    openapi_spec: openapi.OpenAPI,
) -> None:
    path = resources.files("flagsmith_mcp").joinpath(constants.OPENAPI_SPEC_FILENAME)
    fs.create_file(
        str(path),
        contents=openapi_spec.model_dump_json(),
    )


@pytest.fixture
def server() -> FastMCP:
    return server_module.create_server(config.Settings())


@pytest.fixture
async def client(server: FastMCP) -> AsyncIterator[Client[FastMCPTransport]]:
    async with Client(transport=server) as connected:
        yield connected


@pytest.fixture
def http_client_factory() -> HTTPClientFactoryFixture:
    @asynccontextmanager
    async def factory(server: FastMCP) -> AsyncIterator[httpx.AsyncClient]:
        app = server.http_app(
            path=constants.STREAMABLE_HTTP_PATH,
            middleware=[
                Middleware(RootRouterMiddleware),
                Middleware(ClientInfoSessionMiddleware),
            ],
            stateless_http=True,
        )
        # Fixture setup and teardown run in different tasks, but the
        # lifespan's task group must be entered and exited in the same one
        started, stopping = asyncio.Event(), asyncio.Event()

        async def serve() -> None:
            async with app.lifespan(app):
                started.set()
                await stopping.wait()

        server_task = asyncio.create_task(serve())
        await started.wait()
        try:
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://testserver"
            ) as connected:
                yield connected
        finally:
            stopping.set()
            await server_task

    return factory


@pytest.fixture
async def http_client(
    server: FastMCP,
    http_client_factory: HTTPClientFactoryFixture,
) -> AsyncIterator[httpx.AsyncClient]:
    async with http_client_factory(server) as client:
        yield client
