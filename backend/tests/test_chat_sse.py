import asyncio
import json

import httpx
import pytest

from config import Settings
from groq_client import GroqClient, GroqError
from main import create_app
from models import ChatMessage
from prompts import build_messages, build_system_prompt
from sse import SSE_DONE, sse_comment, sse_event, sse_stream
from test_app_basics import ALLOWED, SECRET, running

HI = {"messages": [{"role": "user", "content": "hi"}]}


def routed(chat: httpx.MockTransport, seen: list | None = None) -> httpx.MockTransport:
    """Answer the startup /models check, delegate chat calls to `chat`."""

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/models"):
            return httpx.Response(200, json={"data": [{"id": "openai/gpt-oss-20b"}]})
        if seen is not None:
            seen.append(json.loads(request.content))
        return chat.handler(request)

    return httpx.MockTransport(handler)


def make_app(transport, **settings):
    gc = GroqClient(SECRET, "openai/gpt-oss-20b", transport=transport)
    return create_app(Settings(GROQ_API_KEY=SECRET, ALLOWED_ORIGINS=ALLOWED, **settings), client=gc)


@pytest.fixture
def chat_client(stub_transport):
    """chat_client(tokens, seen=None, **settings) -> async context manager yielding an httpx client."""

    def make(tokens, seen=None, **settings):
        return running(make_app(routed(stub_transport(tokens), seen), **settings))

    return make


def tokens_in(body: str) -> list[str]:
    out = []
    for f in (f for f in body.split("\n\n") if f):
        assert f.startswith("data: "), f
        if f != "data: [DONE]":
            out.append(json.loads(f[len("data: "):])["token"])
    return out


# ---- frame helpers ---------------------------------------------------------

def test_sse_event_is_json_encoded_single_frame():
    assert sse_event({"token": "Gau"}) == 'data: {"token": "Gau"}\n\n'


@pytest.mark.parametrize(
    "tok",
    ["- a\n- b", "line\r\nnext", "\n\n", "data: x\n\ndata: y", "  lead and trail  ", "é 日本  ", ""],
)
def test_token_round_trips_byte_for_byte(tok):
    frame = sse_event({"token": tok})
    assert frame.endswith("\n\n") and "\n\n" not in frame[:-2]
    assert frame.count("\n") == 2  # only the terminator; payload newlines are escaped
    assert json.loads(frame[len("data: "):-2])["token"] == tok


def test_sse_comment_format():
    assert sse_comment("ping") == ": ping\n\n"
    assert SSE_DONE == "data: [DONE]\n\n"


# ---- endpoint --------------------------------------------------------------

async def test_streams_token_events_then_done(chat_client):
    async with chat_client(["Gau", "rav"]) as c:
        body = (await c.post("/api/chat", json=HI)).text
    assert 'data: {"token": "Gau"}' in body
    assert tokens_in(body) == ["Gau", "rav"]
    assert body.rstrip().endswith("data: [DONE]")


async def test_token_with_newlines_is_json_encoded_not_raw(chat_client):
    async with chat_client(["- a\n- b"]) as c:
        body = (await c.post("/api/chat", json=HI)).text
    assert "\\n" in body
    assert "\ndata: - b" not in body
    assert tokens_in(body) == ["- a\n- b"]


async def test_token_containing_literal_data_prefix_is_safe(chat_client):
    async with chat_client(['see data: {"x":1}']) as c:
        body = (await c.post("/api/chat", json=HI)).text
    # Count frame starts, not substrings: the token text itself contains "data: "
    # (safely, inside the JSON string), so a substring count would be 3.
    assert sum(1 for line in body.split("\n") if line.startswith("data: ")) == 2
    assert tokens_in(body) == ['see data: {"x":1}']


async def test_whitespace_tokens_pass_through_untouched(chat_client):
    toks = [" ", "\n", "  x ", "\n\n"]
    async with chat_client(toks) as c:
        body = (await c.post("/api/chat", json=HI)).text
    assert tokens_in(body) == toks


async def test_groq_failure_emits_error_event_not_500(error_transport):
    app = make_app(routed(error_transport(429)))
    async with running(app) as c:
        r = await c.post("/api/chat", json=HI)
    assert r.status_code == 200
    assert '"error"' in r.text and r.text.rstrip().endswith("data: [DONE]")
    assert SECRET not in r.text
    assert "stub" not in r.text and "429" not in r.text  # no upstream detail


async def test_sse_headers_set(chat_client):
    async with chat_client(["x"]) as c:
        h = (await c.post("/api/chat", json=HI)).headers
    assert h["content-type"].startswith("text/event-stream")
    assert h["cache-control"] == "no-cache"
    assert h["x-accel-buffering"] == "no"


async def test_message_over_4000_chars_rejected(chat_client):
    async with chat_client(["x"]) as c:
        r = await c.post("/api/chat", json={"messages": [{"role": "user", "content": "x" * 4001}]})
        ok = await c.post("/api/chat", json={"messages": [{"role": "user", "content": "x" * 4000}]})
    assert r.status_code == 422
    assert ok.status_code == 200


async def test_job_description_over_8000_chars_rejected(chat_client):
    async with chat_client(["x"]) as c:
        r = await c.post("/api/chat", json={**HI, "job_description": "j" * 8001})
        ok = await c.post("/api/chat", json={**HI, "job_description": "j" * 8000})
    assert r.status_code == 422
    assert ok.status_code == 200


async def test_bad_role_and_empty_messages_rejected(chat_client):
    async with chat_client(["x"]) as c:
        bad_role = await c.post("/api/chat", json={"messages": [{"role": "system", "content": "x"}]})
        empty = await c.post("/api/chat", json={"messages": []})
    assert bad_role.status_code == 422
    assert empty.status_code == 422


async def test_request_to_groq_uses_temperature_profile_and_job_description(chat_client):
    seen: list = []
    async with chat_client(["x"], seen=seen) as c:
        await c.post("/api/chat", json={**HI, "job_description": "We need a unicorn wrangler"})
    (payload,) = seen
    assert payload["temperature"] == 0.2 and payload["stream"] is True
    assert payload["messages"][0]["role"] == "system"
    assert "Gaurav Jha" in payload["messages"][0]["content"]
    assert "unicorn wrangler" in payload["messages"][0]["content"]
    assert payload["messages"][-1] == {"role": "user", "content": "hi"}


async def test_missing_client_returns_503_and_portfolio_still_serves():
    app = create_app(Settings(GROQ_API_KEY="", ALLOWED_ORIGINS=ALLOWED))
    async with running(app) as c:
        r = await c.post("/api/chat", json=HI)
        assert r.status_code == 503
        assert "detail" in r.json()
        assert (await c.get("/health")).status_code == 200


# ---- build_messages --------------------------------------------------------

def test_history_truncated_to_last_20_turns():
    msgs = build_messages("{}", [ChatMessage(role="user", content=str(i)) for i in range(50)], None)
    assert len(msgs) == 21
    assert msgs[1]["content"] == "30"
    assert msgs[0] == {"role": "system", "content": build_system_prompt("{}", None)}


# ---- rate limiting ---------------------------------------------------------

async def test_rate_limit_returns_429_on_21st_request_before_groq(chat_client):
    seen: list = []
    async with chat_client(["x"], seen=seen) as c:
        for _ in range(20):
            assert (await c.post("/api/chat", json=HI)).status_code == 200
        assert (await c.post("/api/chat", json=HI)).status_code == 429
    assert len(seen) == 20  # the 21st never reached Groq


async def test_health_and_profile_are_never_rate_limited(chat_client):
    async with chat_client(["x"]) as c:
        for _ in range(30):
            assert (await c.get("/health")).status_code == 200
            assert (await c.get("/api/profile")).status_code == 200


def test_limiter_is_built_once_and_lives_on_app_state(stub_transport):
    app = make_app(routed(stub_transport(["x"])))
    limiter = app.state.rate_limiter
    assert limiter._max_requests == 20 and limiter._window == 60.0


async def test_spoofed_leftmost_forwarded_for_is_keyed_on_real_peer(chat_client):
    async with chat_client(["x"]) as c:
        for i in range(20):
            hdr = {"X-Forwarded-For": f"6.6.6.{i}, 203.0.113.9"}
            assert (await c.post("/api/chat", json=HI, headers=hdr)).status_code == 200
        # a fresh spoofed prefix must not buy a fresh bucket
        spoof = await c.post("/api/chat", json=HI, headers={"X-Forwarded-For": "1.1.1.1, 203.0.113.9"})
        other = await c.post("/api/chat", json=HI, headers={"X-Forwarded-For": "6.6.6.0, 198.51.100.7"})
    assert spoof.status_code == 429
    assert other.status_code == 200


async def test_no_forwarded_for_falls_back_to_peer_address(chat_client):
    async with chat_client(["x"]) as c:
        for _ in range(20):
            assert (await c.post("/api/chat", json=HI)).status_code == 200
        assert (await c.post("/api/chat", json=HI)).status_code == 429


async def test_trusted_proxy_hops_is_configurable(chat_client):
    async with chat_client(["x"], TRUSTED_PROXY_HOPS=2) as c:
        for i in range(20):
            hdr = {"X-Forwarded-For": f"6.6.6.{i}, 203.0.113.9, 10.0.0.1"}
            assert (await c.post("/api/chat", json=HI, headers=hdr)).status_code == 200
        hdr = {"X-Forwarded-For": "7.7.7.7, 203.0.113.9, 10.0.0.1"}
        assert (await c.post("/api/chat", json=HI, headers=hdr)).status_code == 429


def test_trusted_proxy_hops_default_is_one():
    assert Settings(GROQ_API_KEY="").TRUSTED_PROXY_HOPS == 1


# ---- stream behaviour: keepalive and disconnect ---------------------------

async def collect(gen):
    return [f async for f in gen]


async def test_stream_error_event_and_done_for_groq_error():
    async def source():
        yield "a"
        raise GroqError("secret upstream body gsk_XYZ", 500)

    out = await collect(sse_stream(source(), ping_interval=5))
    assert out[0] == sse_event({"token": "a"})
    assert out[1].startswith('data: {"error"')
    assert "gsk_XYZ" not in out[1] and "upstream" not in out[1]
    assert out[-1] == SSE_DONE and len(out) == 3


async def test_unexpected_exception_also_ends_with_safe_error_and_done():
    async def source():
        raise RuntimeError("boom gsk_XYZ")
        yield  # pragma: no cover

    out = await collect(sse_stream(source(), ping_interval=5))
    assert out[0].startswith('data: {"error"')
    assert "gsk_XYZ" not in out[0] and "boom" not in out[0]
    assert out[-1] == SSE_DONE


async def test_ping_emitted_while_idle_and_no_token_lost_or_reordered():
    release = asyncio.Event()

    async def source():
        yield "first"
        await release.wait()
        yield "second"
        yield "third"

    ping = sse_comment("ping")
    out = []
    async for frame in sse_stream(source(), ping_interval=0.02):
        out.append(frame)
        if out.count(ping) >= 3:
            release.set()
    toks = [f for f in out if f.startswith("data: {")]
    assert out.count(ping) >= 3
    assert toks == [sse_event({"token": t}) for t in ("first", "second", "third")]
    assert out[-1] == SSE_DONE


async def test_token_is_not_delayed_by_ping_interval():
    async def source():
        yield "fast"

    async with asyncio.timeout(1):  # interval is 60s; a timer-bound loop would hang
        out = await collect(sse_stream(source(), ping_interval=60))
    assert out == [sse_event({"token": "fast"}), SSE_DONE]


async def test_closing_stream_closes_upstream_generator():
    """Visitor disconnect: the response iterator is closed. That must propagate
    to the Groq generator so the upstream HTTP stream is released."""
    closed = asyncio.Event()

    async def source():
        try:
            yield "a"
            await asyncio.sleep(3600)
            yield "never"
        finally:
            closed.set()

    gen = sse_stream(source(), ping_interval=60)
    assert await anext(gen) == sse_event({"token": "a"})
    await gen.aclose()
    assert closed.is_set()


async def test_cancelling_consumer_task_closes_upstream_generator():
    closed = asyncio.Event()
    started = asyncio.Event()

    async def source():
        try:
            yield "a"
            started.set()
            await asyncio.sleep(3600)
        finally:
            closed.set()

    async def consume():
        async for _ in sse_stream(source(), ping_interval=60):
            pass

    task = asyncio.create_task(consume())
    await asyncio.wait_for(started.wait(), 1)
    task.cancel()
    with pytest.raises(asyncio.CancelledError):
        await task
    assert closed.is_set()


async def test_http_disconnect_stops_the_upstream_stream_end_to_end():
    """Drive the real ASGI app by hand: send a request, take one token, then send
    http.disconnect. The upstream Groq stream must be closed."""
    closed = asyncio.Event()
    first_sent = asyncio.Event()

    class HangingClient:
        async def stream_chat(self, messages, temperature):
            try:
                yield "hello"
                await asyncio.sleep(3600)
            finally:
                closed.set()

    app = create_app(Settings(GROQ_API_KEY="", ALLOWED_ORIGINS=ALLOWED))
    app.state.client = HangingClient()
    body = json.dumps(HI).encode()
    disconnect = asyncio.Event()
    sent_body = False

    async def receive():
        nonlocal sent_body
        if not sent_body:
            sent_body = True
            return {"type": "http.request", "body": body, "more_body": False}
        await disconnect.wait()
        return {"type": "http.disconnect"}

    async def send(message):
        if message["type"] == "http.response.body" and message.get("body"):
            first_sent.set()

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST",
        "path": "/api/chat", "raw_path": b"/api/chat", "query_string": b"", "root_path": "",
        "scheme": "http", "server": ("test", 80), "client": ("1.2.3.4", 1),
        "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
    }
    task = asyncio.create_task(app(scope, receive, send))
    await asyncio.wait_for(first_sent.wait(), 2)
    assert not closed.is_set()
    disconnect.set()
    await asyncio.wait_for(task, 2)
    assert closed.is_set()


async def test_more_than_100_messages_rejected(chat_client):
    msg = {"role": "user", "content": "x"}
    async with chat_client(["x"]) as c:
        too_many = await c.post("/api/chat", json={"messages": [msg] * 101})
        ok = await c.post("/api/chat", json={"messages": [msg] * 100})
    assert too_many.status_code == 422
    assert ok.status_code == 200


async def test_groq_error_is_logged_with_status_but_never_body_or_key(caplog):
    async def source():
        raise GroqError("body: gsk_LEAK upstream says no", 429)
        yield  # pragma: no cover

    with caplog.at_level("WARNING", logger="chat_with_gaurav"):
        await collect(sse_stream(source(), ping_interval=5))
    assert "429" in caplog.text and "GroqError" in caplog.text
    assert "gsk_LEAK" not in caplog.text and "upstream says no" not in caplog.text


async def test_upstream_cleanup_failure_does_not_escape_teardown():
    async def source():
        try:
            yield "a"
            await asyncio.sleep(3600)
        finally:
            raise RuntimeError("cleanup blew up")

    gen = sse_stream(source(), ping_interval=60)
    assert await anext(gen) == sse_event({"token": "a"})
    await gen.aclose()  # must not raise


async def test_cleanup_failure_after_normal_end_does_not_lose_done():
    async def source():
        try:
            yield "a"
        finally:
            raise RuntimeError("cleanup blew up")

    out = await collect(sse_stream(source(), ping_interval=5))
    assert out[-1] == SSE_DONE


async def test_429_carries_retry_after_header(chat_client):
    async with chat_client(["x"]) as c:
        for _ in range(20):
            await c.post("/api/chat", json=HI)
        r = await c.post("/api/chat", json=HI)
    assert r.status_code == 429
    assert r.headers["retry-after"] == "60"
