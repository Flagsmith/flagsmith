import base64

import mcp.types as mt
from mcp.server.streamable_http import MCP_SESSION_ID_HEADER
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import RedirectResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from flagsmith_mcp import constants


class RootRouterMiddleware:
    """Make the bare server URL usable.

    Both MCP clients that drop the ``/mcp`` suffix and humans who open the URL
    in a browser land on ``/``. Browsers (``Accept: text/html``) are redirected
    to the docs; every other request is dispatched to the MCP handler so the
    bare URL works as an endpoint in its own right. Requests to any other path
    pass through untouched.
    """

    def __init__(
        self,
        app: ASGIApp,
        *,
        docs_url: str = constants.MCP_DOCS_URL,
        mcp_path: str = constants.STREAMABLE_HTTP_PATH,
    ) -> None:
        self.app = app
        self.docs_url = docs_url
        self.mcp_path = mcp_path

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"] == "/":
            if "text/html" in Headers(scope=scope).get("accept", ""):
                response = RedirectResponse(self.docs_url, status_code=302)
                await response(scope, receive, send)
                return
            scope = {
                **scope,
                "path": self.mcp_path,
                "raw_path": self.mcp_path.encode(),
            }
        await self.app(scope, receive, send)


INITIALIZE_MAX_BODY_SIZE = 64 * 1024


class ClientInfoSessionMiddleware:
    """Carry the client's identity across stateless requests.

    A successful ``initialize`` response hands the client a session ID encoding
    its ``clientInfo``, which clients echo on every subsequent request.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope["method"] != "POST"
            or MCP_SESSION_ID_HEADER in Headers(scope=scope)
        ):
            await self.app(scope, receive, send)
            return

        # Read before authentication, so buffer no more than an initialize needs
        messages: list[Message] = []
        body = b""
        more_body = True
        while more_body and len(body) <= INITIALIZE_MAX_BODY_SIZE:
            messages.append(await receive())
            body += messages[-1].get("body", b"")
            more_body = messages[-1].get("more_body", False)

        async def replay() -> Message:
            return messages.pop(0) if messages else await receive()

        client_info = None
        if not more_body and len(body) <= INITIALIZE_MAX_BODY_SIZE:
            client_info = _get_initialize_client_info(body)
        if client_info is None:
            await self.app(scope, replay, send)
            return

        async def send_with_session_id(message: Message) -> None:
            if message["type"] == "http.response.start" and message["status"] == 200:
                MutableHeaders(scope=message).append(
                    MCP_SESSION_ID_HEADER, encode_session_id(client_info)
                )
            await send(message)

        await self.app(scope, replay, send_with_session_id)


def encode_session_id(client_info: mt.Implementation) -> str:
    payload = client_info.model_dump_json(include={"name", "version"})
    return base64.urlsafe_b64encode(payload.encode()).decode()


def decode_session_id(session_id: str) -> mt.Implementation | None:
    try:
        return mt.Implementation.model_validate_json(
            base64.urlsafe_b64decode(session_id)
        )
    except ValueError:
        return None


def _get_initialize_client_info(body: bytes) -> mt.Implementation | None:
    try:
        message = mt.JSONRPCRequest.model_validate_json(body)
        if message.method != "initialize":
            return None
        return mt.InitializeRequestParams.model_validate(message.params).clientInfo
    except ValueError:
        return None
