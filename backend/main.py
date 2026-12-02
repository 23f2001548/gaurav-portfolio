import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import Settings
from deps import RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW_SECONDS
from groq_client import GroqClient, GroqError
from limits import BodySizeLimitMiddleware
from models import Candidate
from profile_store import load_profile
from ratelimit import RateLimiter
from routes import router

log = logging.getLogger("chat_with_gaurav")

# uvicorn accepts no requests until startup finishes, and keep-awake/health
# pings hit /health. A slow Groq must not hold startup (GroqClient's own read
# timeout is 60s), so the advisory check is capped well below that.
MODEL_CHECK_TIMEOUT = 5.0


async def _check_model(client: GroqClient, model: str) -> None:
    """Warn if `model` is not offered by Groq. Never raises: the portfolio
    must keep serving even when this check cannot be completed."""
    try:
        available = await asyncio.wait_for(client.list_models(), MODEL_CHECK_TIMEOUT)
    except TimeoutError:
        log.warning(
            "Groq model check timed out after %.0fs for %r; continuing.",
            MODEL_CHECK_TIMEOUT, model,
        )
        return
    except Exception as exc:  # noqa: BLE001 - any failure here must be non-fatal
        # GroqError messages are key-free by construction; for anything else
        # log only the type, never str(exc).
        detail = str(exc) if isinstance(exc, GroqError) else type(exc).__name__
        log.warning("Could not verify Groq model %r at startup (%s); continuing.", model, detail)
        return
    if model not in available:
        log.warning("Configured model %r is not in Groq's model list; chat may fail.", model)


def create_app(settings: Settings, client: GroqClient | None = None) -> FastAPI:
    # Fail fast: an invalid profile raises ProfileError here, so wrong facts
    # about a real person are never served.
    profile = load_profile(settings.PROFILE_PATH)

    api_key = settings.GROQ_API_KEY.get_secret_value()
    if client is None and api_key:
        client = GroqClient(api_key, settings.GROQ_MODEL)
    if client is None:
        # Deliberately not fatal: /health and /api/profile must survive.
        # Chat endpoints will answer 503 when they find no client.
        log.warning("GROQ_API_KEY is not set; chat is disabled, portfolio still served.")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if app.state.client is not None:
            await _check_model(app.state.client, settings.GROQ_MODEL)
        yield

    app = FastAPI(lifespan=lifespan)
    app.state.settings = settings
    app.state.profile = profile
    app.state.client = client
    # Built once: a per-request limiter would never see a second request.
    app.state.rate_limiter = RateLimiter(RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW_SECONDS)

    # Added first = innermost: CORS wraps it, so a 413 still gets CORS headers.
    app.add_middleware(BodySizeLimitMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.get("/health")
    async def health() -> dict:
        return {"status": "ok"}

    @app.get("/api/profile", response_model=Candidate)
    async def get_profile() -> Candidate:
        return profile

    app.include_router(router)

    return app


app = create_app(Settings())
