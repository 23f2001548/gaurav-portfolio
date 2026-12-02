"""Server-Sent Events framing and the keepalive-aware streaming loop.

Framing rule: every payload is JSON-encoded. Model tokens are markdown, so they
contain newlines constantly and may contain the literal text "data:"; a raw
interpolation would split or forge frames. json.dumps escapes newlines, so a
frame is always exactly one `data:` line plus the blank-line terminator.
"""
import asyncio
import json
import logging
from collections.abc import AsyncIterator

from groq_client import GroqError

log = logging.getLogger("chat_with_gaurav")

SSE_DONE = "data: [DONE]\n\n"

# Fixed, visitor-safe text. Never derived from the exception: upstream error
# bodies and anything key-adjacent must not reach a browser.
STREAM_ERROR_MESSAGE = "The assistant is temporarily unavailable. Please try again in a moment."


def sse_event(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"


def sse_comment(text: str) -> str:
    return f": {text}\n\n"


async def sse_stream(
    tokens: AsyncIterator[str], ping_interval: float = 15.0
) -> AsyncIterator[str]:
    """Turn a token iterator into SSE frames, always ending with [DONE].

    Keepalive design: one `anext()` task is in flight at a time and is never
    cancelled by the timer. We wait on it with a timeout; if the timeout fires
    we emit a ping and keep waiting on the *same* task. So a token is yielded
    the instant it arrives (the wait ends when the task completes, not when the
    timer does) and none can be dropped (nothing is cancelled mid-await).

    Disconnect: when the client goes away the server cancels/closes this
    generator; the `finally` cancels the in-flight fetch and closes the source,
    which closes the upstream Groq HTTP stream and stops spending quota.
    """
    pending: asyncio.Future | None = None
    try:
        while True:
            if pending is None:
                pending = asyncio.ensure_future(anext(tokens))
            done, _ = await asyncio.wait({pending}, timeout=ping_interval)
            if not done:
                yield sse_comment("ping")
                continue
            fetch, pending = pending, None
            try:
                token = fetch.result()
            except StopAsyncIteration:
                break
            yield sse_event({"token": token})
    except GroqError as exc:
        # Operator-facing only: status and type, never the message/body/key.
        log.warning("Groq stream failed (%s, status=%s)", type(exc).__name__, exc.status)
        yield sse_event({"error": STREAM_ERROR_MESSAGE})
    except Exception as exc:  # noqa: BLE001 - headers are sent; cannot become a 500
        log.error("Unexpected error while streaming chat: %s", type(exc).__name__)
        yield sse_event({"error": STREAM_ERROR_MESSAGE})
    finally:
        # Cleanup must never surface as a teardown error. CancelledError of the
        # cleanup itself is a BaseException and deliberately not swallowed.
        try:
            if pending is not None:
                pending.cancel()
                await asyncio.gather(pending, return_exceptions=True)
            aclose = getattr(tokens, "aclose", None)
            if aclose is not None:
                await aclose()
        except Exception as exc:  # noqa: BLE001
            log.warning("Ignored error closing upstream stream: %s", type(exc).__name__)
    yield SSE_DONE
