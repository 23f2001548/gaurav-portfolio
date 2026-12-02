"""Guards shared by every endpoint that spends LLM quota.

`routes.router` is built with `dependencies=[Depends(guarded_client)]`, so every
route registered on it is rate-limited and 503-checked whether or not its
handler mentions the guard; handlers that need the client still declare
`Depends(guarded_client)`, which FastAPI caches per request (one limiter hit).
/health and /api/profile are defined on the app itself, outside the router, and
are deliberately unguarded (uptime monitors ping them). tests/test_guards.py
enforces both facts by walking app.routes.
"""
from fastapi import HTTPException, Request

from groq_client import GroqClient

RATE_LIMIT_REQUESTS = 20
RATE_LIMIT_WINDOW_SECONDS = 60.0


def client_ip(request: Request, trusted_hops: int) -> str:
    """Rate-limit key. The Nth X-Forwarded-For entry from the right is the
    address our own trusted proxy saw; everything left of it is whatever the
    client chose to send. Without the header (or with fewer entries than
    trusted hops) the direct peer is the only honest answer."""
    if trusted_hops > 0:
        parts = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
        if len(parts) >= trusted_hops:
            return parts[-trusted_hops]
    return request.client.host if request.client else "unknown"


def guarded_client(request: Request) -> GroqClient:
    """Rate-limit, then require a configured LLM client; return the client.

    Rate limit first: a throttled request must never reach Groq."""
    state = request.app.state
    key = client_ip(request, state.settings.TRUSTED_PROXY_HOPS)
    if not state.rate_limiter.allow(key):
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait a minute.",
            headers={"Retry-After": str(int(RATE_LIMIT_WINDOW_SECONDS))},
        )
    if state.client is None:
        raise HTTPException(status_code=503, detail="This feature is temporarily unavailable.")
    return state.client
