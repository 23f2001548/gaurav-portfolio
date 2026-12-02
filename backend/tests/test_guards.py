import json

from test_app_basics import running
from test_chat_sse import make_app, routed
from test_match import JD, VALID, seq_transport

UNGUARDED = {"/health", "/api/profile"}


class DenyAll:
    def allow(self, key):
        return False


def operations(app):
    """Every (method, path) the app serves, including routes added via
    include_router (newer FastAPI hides those from app.routes)."""
    return [
        (m.upper(), path)
        for path, item in app.openapi()["paths"].items()
        for m in item
        if m in {"get", "post", "put", "patch", "delete"}
    ]


async def test_every_route_is_rate_limited_except_the_two_exempt_ones(stub_transport):
    app = make_app(routed(stub_transport(["x"])))
    app.state.rate_limiter = DenyAll()
    ops = operations(app)
    assert {p for _, p in ops} >= UNGUARDED | {"/api/chat", "/api/match"}
    async with running(app) as c:
        for method, path in ops:
            r = await c.request(method, path, json={})
            assert (r.status_code == 429) == (path not in UNGUARDED), (method, path, r.status_code)


async def test_every_non_exempt_route_answers_503_without_a_client():
    from config import Settings
    from main import create_app
    from test_app_basics import ALLOWED

    app = create_app(Settings(GROQ_API_KEY="", ALLOWED_ORIGINS=ALLOWED))
    async with running(app) as c:
        for method, path in operations(app):
            r = await c.request(method, path, json={})
            assert (r.status_code == 503) == (path not in UNGUARDED), (method, path, r.status_code)


async def test_guard_counts_once_per_request_not_twice():
    # handler also declares Depends(guarded_client); a double count would
    # halve the effective limit to 10.
    async with running(make_app(routed(seq_transport([json.dumps(VALID)] * 25)))) as c:
        for i in range(20):
            assert (await c.post("/api/match", json=JD)).status_code == 200, i
        assert (await c.post("/api/match", json=JD)).status_code == 429


async def test_exempt_paths_never_consume_the_budget(stub_transport):
    async with running(make_app(routed(stub_transport(["x"])))) as c:
        for _ in range(50):
            await c.get("/health")
            await c.get("/api/profile")
        chat = {"messages": [{"role": "user", "content": "hi"}]}
        assert (await c.post("/api/chat", json=chat)).status_code == 200
