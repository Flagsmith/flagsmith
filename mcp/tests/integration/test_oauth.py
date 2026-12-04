from collections.abc import AsyncIterator

import httpx
import pytest
from conftest import HTTPClientFactoryFixture
from fastmcp import FastMCP
from pytest_mock import MockerFixture
from respx import MockRouter

from flagsmith_mcp import config
from flagsmith_mcp import server as server_module

PRM_PATH = "/.well-known/oauth-protected-resource"
TOKEN_VALIDATION_URL = "https://api.flagsmith.com/api/v1/organisations/"
PING = {"jsonrpc": "2.0", "id": 1, "method": "ping"}


async def _ping(http_client: httpx.AsyncClient, authorization: str) -> httpx.Response:
    return await http_client.post(
        "/mcp",
        json=PING,
        headers={
            "Accept": "application/json, text/event-stream",
            "Authorization": authorization,
        },
    )


@pytest.fixture
def server_with_flagsmith_api_token() -> FastMCP:
    return server_module.create_server(
        config.Settings(flagsmith_api_token="secret.token")
    )


@pytest.fixture
async def http_client_with_flagsmith_api_token(
    server_with_flagsmith_api_token: FastMCP,
    http_client_factory: HTTPClientFactoryFixture,
) -> AsyncIterator[httpx.AsyncClient]:
    async with http_client_factory(server_with_flagsmith_api_token) as client:
        yield client


async def test_http_no_token__serves_protected_resource_metadata(
    http_client: httpx.AsyncClient,
) -> None:
    # Given OAuth discovery is active (server fixture: http, no static token)
    response = await http_client.get(PRM_PATH)

    # Then it advertises the Flagsmith AS and the mcp scope (RFC 9728), and the
    # resource is the server origin
    assert response.status_code == 200
    body = response.json()
    assert body["resource"] == "http://127.0.0.1:8000/"
    assert body["authorization_servers"] == ["https://api.flagsmith.com/"]
    assert body["scopes_supported"] == ["mcp"]


async def test_http_no_token__missing_authorization__401_points_at_prm(
    http_client: httpx.AsyncClient,
) -> None:
    # When a request reaches the MCP endpoint with no credential
    response = await http_client.post("/mcp")

    # Then it 401s (no API round-trip) and points the client at the PRM
    assert response.status_code == 401
    assert PRM_PATH in response.headers["www-authenticate"]


async def test_http_no_token__non_bearer_credential__accepted_without_validation(
    http_client: httpx.AsyncClient,
    respx_mock: MockRouter,
) -> None:
    # When a request carries a non-Bearer (Api-Key) credential
    response = await _ping(http_client, "Api-Key ser.secret")

    # Then the gate accepts it without calling the API
    assert response.status_code == 200
    assert not respx_mock.calls


async def test_http_no_token__bearer_token_rejected_by_api__401_invalid_token(
    http_client: httpx.AsyncClient,
    respx_mock: MockRouter,
) -> None:
    # Given the API rejects the token
    route = respx_mock.get(TOKEN_VALIDATION_URL).respond(status_code=401)

    # When
    responses = [await _ping(http_client, "Bearer expired") for _ in range(2)]

    # Then
    for response in responses:
        assert response.status_code == 401
        assert 'error="invalid_token"' in response.headers["www-authenticate"]
    assert route.call_count == 1


@pytest.mark.parametrize("api_status_code", [200, 429])
async def test_http_no_token__bearer_token_not_rejected_by_api__served_and_cached(
    http_client: httpx.AsyncClient,
    respx_mock: MockRouter,
    api_status_code: int,
) -> None:
    # Given
    route = respx_mock.get(
        TOKEN_VALIDATION_URL, headers={"Authorization": "Bearer valid"}
    ).respond(status_code=api_status_code)

    # When
    responses = [await _ping(http_client, "Bearer valid") for _ in range(2)]

    # Then
    assert [response.status_code for response in responses] == [200, 200]
    assert route.call_count == 1


@pytest.mark.parametrize(
    "side_effect",
    [httpx.ConnectError("unreachable"), httpx.Response(502)],
    ids=["network-error", "server-error"],
)
async def test_http_no_token__api_unavailable__fails_open_uncached(
    http_client: httpx.AsyncClient,
    respx_mock: MockRouter,
    side_effect: Exception | httpx.Response,
) -> None:
    # Given the API is unavailable
    route = respx_mock.get(TOKEN_VALIDATION_URL).mock(side_effect=[side_effect] * 2)

    # When
    responses = [await _ping(http_client, "Bearer token") for _ in range(2)]

    # Then
    assert [response.status_code for response in responses] == [200, 200]
    assert route.call_count == 2


async def test_http_no_token__bearer_token_expires_after_caching__401_invalid_token(
    http_client: httpx.AsyncClient,
    respx_mock: MockRouter,
    mocker: MockerFixture,
) -> None:
    # Given a cached valid token that has since expired
    mocker.patch("flagsmith_mcp.oauth.TOKEN_CACHE_TTL_SECONDS", 0)
    respx_mock.get(TOKEN_VALIDATION_URL).mock(
        side_effect=[httpx.Response(200), httpx.Response(401)]
    )

    # When
    responses = [await _ping(http_client, "Bearer token") for _ in range(2)]

    # Then
    assert [response.status_code for response in responses] == [200, 401]


async def test_http_no_token__bearer_token_cache_full__revalidates_evicted_token(
    http_client: httpx.AsyncClient,
    respx_mock: MockRouter,
    mocker: MockerFixture,
) -> None:
    # Given the cache holds a single validation result
    mocker.patch("flagsmith_mcp.oauth.TOKEN_CACHE_MAX_SIZE", 1)
    first = respx_mock.get(
        TOKEN_VALIDATION_URL, headers={"Authorization": "Bearer first"}
    ).respond(json={})
    respx_mock.get(
        TOKEN_VALIDATION_URL, headers={"Authorization": "Bearer second"}
    ).respond(json={})

    # When
    for token in ["first", "second", "first"]:
        await _ping(http_client, f"Bearer {token}")

    # Then
    assert first.call_count == 2


async def test_http_static_token__no_oauth_resource(
    http_client_with_flagsmith_api_token: httpx.AsyncClient,
) -> None:
    # Given a static token (pure pass-through, OAuth disabled)
    response = await http_client_with_flagsmith_api_token.get(PRM_PATH)

    # Then no protected-resource metadata is served
    assert response.status_code == 404
