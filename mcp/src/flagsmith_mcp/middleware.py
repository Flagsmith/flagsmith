import base64

import mcp.types as mt
from mcp.server.streamable_http import MCP_SESSION_ID_HEADER
from starlette.datastructures import Headers
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import RedirectResponse, Response
from starlette.types import ASGIApp, Receive, Scope, Send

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


class ClientInfoSessionMiddleware(BaseHTTPMiddleware):
    """Carry the client's identity across stateless requests.

    A successful ``initialize`` response hands the client a session ID encoding
    its ``clientInfo``, which clients echo on every subsequent request.
    """

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        # Read before authentication, so only small, length-delimited bodies
        content_length = request.headers.get("content-length", "")
        if (
            MCP_SESSION_ID_HEADER in request.headers
            or not content_length.isdigit()
            or int(content_length) > INITIALIZE_MAX_BODY_SIZE
        ):
            return await call_next(request)
        body = await request.body()
        response = await call_next(request)
        if response.status_code == 200:
            try:
                message = mt.JSONRPCRequest.model_validate_json(body)
                params = mt.InitializeRequestParams.model_validate(message.params)
            except ValueError:
                return response
            response.headers[MCP_SESSION_ID_HEADER] = encode_session_id(
                params.clientInfo
            )
        return response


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
