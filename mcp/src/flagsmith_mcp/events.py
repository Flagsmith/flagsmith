import mcp.types as mt
import structlog
from fastmcp.server.dependencies import get_context, get_http_headers
from fastmcp.server.middleware import CallNext, Middleware, MiddlewareContext
from fastmcp.tools.base import ToolResult
from mcp.server.streamable_http import MCP_SESSION_ID_HEADER

from flagsmith_mcp.middleware import decode_session_id

logger = structlog.get_logger("mcp")


def get_client_info() -> mt.Implementation | None:
    """The connected client's self-declared identity, captured by the
    session during initialize, or carried by the session ID over stateless
    HTTP."""
    try:
        client_params = get_context().session.client_params
    except RuntimeError:
        return None
    if client_params is not None:
        return client_params.clientInfo
    if session_id := get_http_headers(include={MCP_SESSION_ID_HEADER}).get(
        MCP_SESSION_ID_HEADER
    ):
        return decode_session_id(session_id)
    return None


class EventLoggingMiddleware(Middleware):
    """Emit structured product events for MCP sessions and tool calls."""

    async def on_initialize(
        self,
        context: MiddlewareContext[mt.InitializeRequest],
        call_next: CallNext[mt.InitializeRequest, mt.InitializeResult | None],
    ) -> mt.InitializeResult | None:
        result = await call_next(context)
        client_info = context.message.params.clientInfo
        logger.info(
            "session.opened",
            flagsmith__mcp__client__name=client_info.name,
            flagsmith__mcp__client__version=client_info.version,
        )
        return result

    async def on_call_tool(
        self,
        context: MiddlewareContext[mt.CallToolRequestParams],
        call_next: CallNext[mt.CallToolRequestParams, ToolResult],
    ) -> ToolResult:
        client_info = get_client_info()
        client_name = client_info.name if client_info else ""
        client_version = client_info.version if client_info else ""
        try:
            result = await call_next(context)
        except Exception:
            logger.info(
                "tool.called",
                tool__name=context.message.name,
                flagsmith__mcp__client__name=client_name,
                flagsmith__mcp__client__version=client_version,
                status="error",
            )
            raise
        logger.info(
            "tool.called",
            tool__name=context.message.name,
            flagsmith__mcp__client__name=client_name,
            flagsmith__mcp__client__version=client_version,
            status="success",
        )
        return result
