"""AI endpoints. Every route here takes `guarded_client`; keep it that way."""
import logging

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse

from deps import guarded_client
from groq_client import GroqClient, GroqError
from matching import MatchError, run_match
from models import ChatRequest, MatchRequest, MatchResult
from prompts import build_messages
from sse import sse_stream

log = logging.getLogger("chat_with_gaurav")

CHAT_TEMPERATURE = 0.2
KEEPALIVE_SECONDS = 15.0

SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",  # stop nginx-style proxies buffering the stream
}

router = APIRouter(dependencies=[Depends(guarded_client)])


@router.post("/api/chat")
async def chat(
    body: ChatRequest, request: Request, groq: GroqClient = Depends(guarded_client)
) -> StreamingResponse:
    messages = build_messages(
        request.app.state.profile.model_dump_json(), body.messages, body.job_description
    )
    return StreamingResponse(
        sse_stream(groq.stream_chat(messages, CHAT_TEMPERATURE), KEEPALIVE_SECONDS),
        media_type="text/event-stream",
        headers=SSE_HEADERS,
    )


@router.post("/api/match", response_model=MatchResult)
async def match(
    body: MatchRequest, request: Request, groq: GroqClient = Depends(guarded_client)
) -> MatchResult:
    try:
        return await run_match(
            groq, request.app.state.profile.model_dump_json(), body.job_description
        )
    except MatchError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from None
    except GroqError as exc:
        # Operator-facing only: status and type, never the message/body/key.
        log.warning("Groq match failed (%s, status=%s)", type(exc).__name__, exc.status)
        raise HTTPException(
            status_code=502, detail="The assessment is temporarily unavailable. Please try again."
        ) from None
