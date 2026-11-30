import json
from collections.abc import AsyncIterator
from typing import Any

import httpx
import pytest
from mcp.types import LATEST_PROTOCOL_VERSION, Implementation
from pytest_structlog import StructuredLogCapture
from respx import MockRouter

from flagsmith_mcp.middleware import INITIALIZE_MAX_BODY_SIZE, decode_session_id

HEADERS = {
    "Accept": "application/json, text/event-stream",
    "Authorization": "Api-Key ser.secret",
}
INITIALIZE: dict[str, Any] = {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
        "protocolVersion": LATEST_PROTOCOL_VERSION,
        "capabilities": {},
        "clientInfo": {"name": "test-client", "version": "1.2.3"},
    },
}
CALL_TOOL = {
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {"name": "list_environments", "arguments": {}},
}


async def _post(
    http_client: httpx.AsyncClient,
    message: dict[str, Any],
    headers: dict[str, str] | None = None,
) -> httpx.Response:
    return await http_client.post(
        "/mcp", json=message, headers={**HEADERS, **(headers or {})}
    )


async def _chunked(body: bytes) -> AsyncIterator[bytes]:
    yield body[:10]
    yield body[10:]


@pytest.mark.parametrize(
    "content",
    [json.dumps(INITIALIZE).encode(), _chunked(json.dumps(INITIALIZE).encode())],
    ids=["content-length", "chunked"],
)
async def test_sessions__initialize__session_id_carries_client_info(
    http_client: httpx.AsyncClient,
    content: bytes | AsyncIterator[bytes],
) -> None:
    # Given an initialize request, with or without a content length
    headers = {**HEADERS, "Content-Type": "application/json"}

    # When
    response = await http_client.post("/mcp", content=content, headers=headers)

    # Then
    assert response.status_code == 200
    assert decode_session_id(response.headers["mcp-session-id"]) == Implementation(
        name="test-client", version="1.2.3"
    )


async def test_sessions__oversized_initialize__no_session_id(
    http_client: httpx.AsyncClient,
) -> None:
    # Given an initialize request too large to be inspected before authentication
    params = {**INITIALIZE["params"], "padding": "x" * INITIALIZE_MAX_BODY_SIZE}

    # When
    response = await _post(http_client, {**INITIALIZE, "params": params})

    # Then it is served, but the client gets no session ID
    assert response.status_code == 200
    assert "mcp-session-id" not in response.headers


async def test_sessions__tool_call_with_echoed_session_id__emits_client_identity(
    http_client: httpx.AsyncClient,
    log: StructuredLogCapture,
    respx_mock: MockRouter,
) -> None:
    # Given
    respx_mock.get("https://api.flagsmith.com/environments/").respond(
        json={"results": []}
    )
    session_id = (await _post(http_client, INITIALIZE)).headers["mcp-session-id"]

    # When
    response = await _post(http_client, CALL_TOOL, {"mcp-session-id": session_id})

    # Then
    assert response.status_code == 200
    assert log.has(
        "tool.called",
        tool__name="list_environments",
        flagsmith__mcp__client__name="test-client",
        flagsmith__mcp__client__version="1.2.3",
        status="success",
    )


@pytest.mark.parametrize(
    "session_headers",
    [{}, {"mcp-session-id": "not-a-session-id"}],
    ids=["missing", "undecodable"],
)
async def test_sessions__tool_call_without_client_info__emits_empty_client_identity(
    http_client: httpx.AsyncClient,
    log: StructuredLogCapture,
    respx_mock: MockRouter,
    session_headers: dict[str, str],
) -> None:
    # Given
    respx_mock.get("https://api.flagsmith.com/environments/").respond(
        json={"results": []}
    )

    # When
    response = await _post(http_client, CALL_TOOL, session_headers)

    # Then the call is served all the same
    assert response.status_code == 200
    assert log.has(
        "tool.called",
        tool__name="list_environments",
        flagsmith__mcp__client__name="",
        flagsmith__mcp__client__version="",
        status="success",
    )
