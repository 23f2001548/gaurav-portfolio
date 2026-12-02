"""Request body size limit.

Pydantic `max_length` is a validation constraint: Starlette has already parsed
the whole JSON body into Python objects by then, so a huge body is fully
materialised before any field cap applies. This middleware bounds the bytes
read in the first place.

The documented caps total roughly 400 KB of chat content plus an 8 KB job
description, so 1 MiB is generous.
"""
from fastapi import HTTPException
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

MAX_BODY_BYTES = 1024 * 1024

_DETAIL = "Request body is too large."


class BodySizeLimitMiddleware:
    """Pure ASGI (not BaseHTTPMiddleware, which buffers bodies).

    Sits inside CORSMiddleware so the 413 still carries CORS headers and the
    browser shows the real error instead of an opaque network failure."""

    def __init__(self, app: ASGIApp, max_bytes: int = MAX_BODY_BYTES):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        declared = dict(scope["headers"]).get(b"content-length")
        if declared is not None:
            try:
                too_big = int(declared) > self.max_bytes
            except ValueError:
                too_big = False  # malformed header; the byte count below still applies
            if too_big:
                await self._reject(scope, receive, send)
                return

        # A chunked request may omit Content-Length, and a header can lie, so
        # count the bytes actually delivered.
        received = 0

        async def bounded_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_bytes:
                    # HTTPException so FastAPI re-raises it as-is (any other
                    # exception while reading the body becomes a 400).
                    raise HTTPException(status_code=413, detail=_DETAIL)
            return message

        await self.app(scope, bounded_receive, send)

    async def _reject(self, scope: Scope, receive: Receive, send: Send) -> None:
        await JSONResponse({"detail": _DETAIL}, status_code=413)(scope, receive, send)
