import httpx
import pytest

from flagsmith_mcp import constants


async def test_root__browser_accept__redirects_to_docs(
    http_client: httpx.AsyncClient,
) -> None:
    # When a browser (Accept: text/html) opens the bare server URL
    response = await http_client.get(
        "/", headers={"Accept": "text/html,application/xhtml+xml"}
    )

    # Then it is redirected to the MCP docs
    assert response.status_code == 302
    assert response.headers["location"] == constants.MCP_DOCS_URL


@pytest.mark.parametrize("method, expected_status", [("GET", 405), ("POST", 401)])
async def test_root__non_browser_request__dispatched_to_mcp_handler(
    http_client: httpx.AsyncClient,
    method: str,
    expected_status: int,
) -> None:
    # When an MCP client hits the bare URL (no `/mcp` suffix, no credential)
    response = await http_client.request(
        method,
        "/",
        headers={"Accept": "application/json, text/event-stream"},
    )

    # Then the request reaches the MCP handler, which refuses GET as a stateless
    # server and gates POST on the missing credential
    assert response.status_code == expected_status
