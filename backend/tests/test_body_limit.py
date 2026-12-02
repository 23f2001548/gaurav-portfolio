import json

import pytest

from limits import MAX_BODY_BYTES
from test_chat_sse import chat_client  # noqa: F401  (fixture)


def padded(total: int) -> bytes:
    """Valid chat JSON padded with trailing whitespace to exactly `total` bytes."""
    core = json.dumps({"messages": [{"role": "user", "content": "hi"}]}).encode()
    return core + b" " * (total - len(core))


async def chunked(data: bytes, size: int = 64 * 1024):
    for i in range(0, len(data), size):
        yield data[i : i + size]


HEADERS = {"Content-Type": "application/json"}


def test_limit_is_one_megabyte():
    assert MAX_BODY_BYTES == 1024 * 1024


async def test_body_at_limit_is_accepted(chat_client):  # noqa: F811
    async with chat_client(["x"]) as c:
        r = await c.post("/api/chat", content=padded(MAX_BODY_BYTES), headers=HEADERS)
    assert r.status_code == 200


async def test_body_one_byte_over_limit_is_413(chat_client):  # noqa: F811
    async with chat_client(["x"]) as c:
        r = await c.post("/api/chat", content=padded(MAX_BODY_BYTES + 1), headers=HEADERS)
    assert r.status_code == 413
    assert "detail" in r.json()


async def test_chunked_body_without_content_length_is_bounded(chat_client):  # noqa: F811
    async with chat_client(["x"]) as c:
        req = c.build_request("POST", "/api/chat", content=chunked(padded(MAX_BODY_BYTES + 1)), headers=HEADERS)
        assert "content-length" not in req.headers  # really chunked
        over = await c.send(req)
        ok = await c.post("/api/chat", content=chunked(padded(MAX_BODY_BYTES)), headers=HEADERS)
    assert over.status_code == 413
    assert ok.status_code == 200


async def test_oversize_body_is_rejected_before_reaching_groq(chat_client):  # noqa: F811
    seen: list = []
    async with chat_client(["x"], seen=seen) as c:
        await c.post("/api/chat", content=padded(MAX_BODY_BYTES + 1), headers=HEADERS)
    assert seen == []


async def test_413_still_carries_cors_headers(chat_client):  # noqa: F811
    hdr = {**HEADERS, "Origin": "http://localhost:5173"}
    async with chat_client(["x"]) as c:
        r = await c.post("/api/chat", content=padded(MAX_BODY_BYTES + 1), headers=hdr)
    assert r.status_code == 413
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


async def test_health_unaffected(chat_client):  # noqa: F811
    async with chat_client(["x"]) as c:
        assert (await c.get("/health")).status_code == 200


async def test_lying_content_length_is_still_bounded(chat_client):  # noqa: F811
    hdr = {**HEADERS, "Content-Length": "10"}
    async with chat_client(["x"]) as c:
        r = await c.post("/api/chat", content=padded(MAX_BODY_BYTES + 1), headers=hdr)
    assert r.status_code == 413


async def test_chunked_413_carries_cors_headers(chat_client):  # noqa: F811
    hdr = {**HEADERS, "Origin": "http://localhost:5173"}
    async with chat_client(["x"]) as c:
        r = await c.post("/api/chat", content=chunked(padded(MAX_BODY_BYTES + 1)), headers=hdr)
    assert r.status_code == 413
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"
