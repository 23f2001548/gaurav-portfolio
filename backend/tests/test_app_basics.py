import asyncio
import logging
from contextlib import asynccontextmanager

import httpx
import pytest

from config import Settings
from groq_client import GroqClient
from main import create_app
from profile_store import ProfileError

ALLOWED = ["https://gauravjha.tech", "https://www.gauravjha.tech", "http://localhost:5173"]
SECRET = "gsk_SECRET_KEY_VALUE"


def models_transport(ids: list[str]) -> httpx.MockTransport:
    return httpx.MockTransport(
        lambda request: httpx.Response(200, json={"data": [{"id": i} for i in ids]})
    )


def make_settings(**kw) -> Settings:
    return Settings(GROQ_API_KEY=SECRET, ALLOWED_ORIGINS=ALLOWED, **kw)


@asynccontextmanager
async def running(app):
    """Run the app's lifespan (startup checks) and yield an httpx client bound to it.

    starlette's TestClient is avoided: with httpx installed it emits a
    DeprecationWarning, and this suite must run clean under -W error."""
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
            yield c


@pytest.fixture
async def client():
    gc = GroqClient(SECRET, "openai/gpt-oss-20b", transport=models_transport(["openai/gpt-oss-20b"]))
    async with running(create_app(make_settings(), client=gc)) as c:
        yield c


async def test_health_returns_ok(client):
    r = await client.get("/health")
    assert r.status_code == 200 and r.json() == {"status": "ok"}


async def test_profile_endpoint_returns_candidate(client):
    body = (await client.get("/api/profile")).json()
    assert body["name"] == "Gaurav Jha"
    assert body["experience"] == []


async def test_profile_endpoint_never_leaks_api_key(client):
    r = await client.get("/api/profile")
    assert "GROQ" not in r.text.upper()
    assert SECRET not in r.text


@pytest.mark.parametrize("origin", ALLOWED)
async def test_allowed_origins_get_cors_header(client, origin):
    r = await client.get("/health", headers={"Origin": origin})
    assert r.headers["access-control-allow-origin"] == origin


async def test_disallowed_origin_gets_no_cors_header(client):
    r = await client.get("/health", headers={"Origin": "https://evil.example"})
    assert r.status_code == 200
    assert "access-control-allow-origin" not in r.headers


async def test_disallowed_origin_preflight_is_rejected(client):
    r = await client.options(
        "/health",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
    )
    assert r.status_code == 400
    assert "access-control-allow-origin" not in r.headers


def test_invalid_profile_fails_app_startup(tmp_path):
    bad = tmp_path / "p.json"
    bad.write_text("{}")
    with pytest.raises(ProfileError):
        create_app(make_settings(PROFILE_PATH=bad))


async def test_unknown_model_warns_but_starts(caplog):
    gc = GroqClient(SECRET, "nope/not-real", transport=models_transport(["openai/gpt-oss-20b"]))
    app = create_app(make_settings(GROQ_MODEL="nope/not-real"), client=gc)
    with caplog.at_level(logging.WARNING):
        async with running(app) as c:
            assert (await c.get("/health")).status_code == 200
            assert (await c.get("/api/profile")).status_code == 200
    assert "nope/not-real" in caplog.text
    assert SECRET not in caplog.text


async def test_failing_model_check_does_not_stop_app(caplog, error_transport):
    gc = GroqClient(SECRET, "openai/gpt-oss-20b", transport=error_transport(429))
    app = create_app(make_settings(), client=gc)
    with caplog.at_level(logging.WARNING):
        async with running(app) as c:
            assert (await c.get("/health")).status_code == 200
            assert (await c.get("/api/profile")).status_code == 200
    assert "429" in caplog.text
    assert SECRET not in caplog.text


async def test_missing_api_key_still_serves_portfolio(caplog):
    with caplog.at_level(logging.WARNING):
        app = create_app(Settings(GROQ_API_KEY="", ALLOWED_ORIGINS=ALLOWED))
        async with running(app) as c:
            assert (await c.get("/health")).status_code == 200
            assert (await c.get("/api/profile")).json()["name"] == "Gaurav Jha"
    assert app.state.client is None
    assert "GROQ_API_KEY" in caplog.text


def test_settings_defaults_and_overrides(monkeypatch):
    monkeypatch.delenv("GROQ_MODEL", raising=False)
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://a.example, https://b.example")
    s = Settings()
    assert s.GROQ_MODEL == "openai/gpt-oss-20b"
    assert s.ALLOWED_ORIGINS == ["https://a.example", "https://b.example"]
    assert Settings(GROQ_MODEL="x").GROQ_MODEL == "x"


def test_settings_default_origins_are_the_three_allowed(monkeypatch):
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    assert Settings().ALLOWED_ORIGINS == ALLOWED


def test_settings_repr_hides_api_key():
    assert SECRET not in repr(make_settings())


async def test_slow_model_check_is_bounded_and_app_starts(caplog, monkeypatch):
    import main

    monkeypatch.setattr(main, "MODEL_CHECK_TIMEOUT", 0.05)

    async def slow(request):
        await asyncio.sleep(5)
        return httpx.Response(200, json={"data": []})

    gc = GroqClient(SECRET, "openai/gpt-oss-20b", transport=httpx.MockTransport(slow))
    app = create_app(make_settings(), client=gc)
    with caplog.at_level(logging.WARNING):
        async with asyncio.timeout(2):
            async with running(app) as c:
                assert (await c.get("/health")).status_code == 200
    assert "timed out" in caplog.text
    assert SECRET not in caplog.text


@pytest.mark.parametrize("bad", [["*"], ["https://gauravjha.tech", "*"], ["https://*.example.com"]])
def test_wildcard_origin_is_rejected(bad):
    with pytest.raises(ValueError, match="ALLOWED_ORIGINS"):
        Settings(ALLOWED_ORIGINS=bad)


def test_wildcard_origin_from_env_is_rejected(monkeypatch):
    monkeypatch.setenv("ALLOWED_ORIGINS", "*")
    with pytest.raises(ValueError, match="ALLOWED_ORIGINS"):
        Settings()
