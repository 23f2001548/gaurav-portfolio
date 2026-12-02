import json

import httpx
import pytest

from groq_client import GroqClient, GroqError
from tests.conftest import sse_body


async def test_stream_chat_yields_tokens_in_order(stub_transport):
    client = GroqClient("k", "m", transport=stub_transport(["He", "llo", " world"]))
    assert [t async for t in client.stream_chat([], 0.2)] == ["He", "llo", " world"]


async def test_stream_chat_passes_newlines_through_untouched(stub_transport):
    client = GroqClient("k", "m", transport=stub_transport(["- a\n", "- b\n"]))
    assert "".join([t async for t in client.stream_chat([], 0.2)]) == "- a\n- b\n"


async def test_rate_limit_raises_groq_error_with_status(error_transport):
    client = GroqClient("k", "m", transport=error_transport(429))
    with pytest.raises(GroqError) as e:
        [t async for t in client.stream_chat([], 0.2)]
    assert e.value.status == 429


async def test_server_error_raises_groq_error(error_transport):
    client = GroqClient("k", "m", transport=error_transport(503))
    with pytest.raises(GroqError):
        [t async for t in client.stream_chat([], 0.2)]


async def test_complete_returns_full_content(stub_transport):
    client = GroqClient("k", "m", transport=stub_transport(["He", "llo", " world\n"]))
    assert await client.complete([], 0.2) == "Hello world\n"


async def test_sse_line_split_across_network_chunks():
    body = sse_body(["Hél", "lo — ok"])

    class SplitStream(httpx.AsyncByteStream):
        # one byte per chunk: every SSE line straddles many chunk boundaries
        async def __aiter__(self):
            for i in range(len(body)):
                yield body[i : i + 1]

    transport = httpx.MockTransport(lambda request: httpx.Response(200, stream=SplitStream()))
    client = GroqClient("k", "m", transport=transport)
    assert [t async for t in client.stream_chat([], 0.2)] == ["Hél", "lo — ok"]


def sse_transport(*events: str) -> httpx.MockTransport:
    """200 response whose body is the given raw `data:` payloads, verbatim."""
    body = "".join(f"data: {e}\n\n" for e in events).encode()
    return httpx.MockTransport(lambda request: httpx.Response(200, content=body))


async def test_error_event_on_200_stream_raises_groq_error():
    secret_detail = "quota-detail-xyz"
    transport = sse_transport(
        '{"choices":[{"delta":{"content":"Hi"}}]}',
        json.dumps({"error": {"message": secret_detail}}),
    )
    client = GroqClient("k", "m", transport=transport)
    with pytest.raises(GroqError) as e:
        [t async for t in client.stream_chat([], 0.2)]
    assert secret_detail not in str(e.value)


async def test_complete_raises_on_error_event_instead_of_returning_empty():
    client = GroqClient("k", "m", transport=sse_transport('{"error": {"message": "x"}}'))
    with pytest.raises(GroqError):
        await client.complete([], 0.2)


@pytest.mark.parametrize("payload", ['[1, 2]', '"text"', '42', '{"choices":[{"delta":null}]}', "not json"])
async def test_malformed_stream_event_raises_groq_error(payload):
    client = GroqClient("k", "m", transport=sse_transport(payload))
    with pytest.raises(GroqError):
        [t async for t in client.stream_chat([], 0.2)]


def models_transport(body) -> httpx.MockTransport:
    return httpx.MockTransport(lambda request: httpx.Response(200, json=body))


async def test_list_models_returns_ids():
    body = {"data": [{"id": "openai/gpt-oss-20b"}, {"id": "other"}]}
    client = GroqClient("k", "m", transport=models_transport(body))
    assert await client.list_models() == ["openai/gpt-oss-20b", "other"]


@pytest.mark.parametrize("body", [[1], {"nodata": 1}, {"data": [{"x": 1}]}, {"data": None}])
async def test_list_models_parse_failure_raises_groq_error(body):
    client = GroqClient("k", "m", transport=models_transport(body))
    with pytest.raises(GroqError):
        await client.list_models()


async def test_list_models_non_json_raises_groq_error():
    transport = httpx.MockTransport(lambda request: httpx.Response(200, content=b"<html>"))
    with pytest.raises(GroqError):
        await GroqClient("k", "m", transport=transport).list_models()


async def test_stream_chat_sends_expected_request():
    # Recording transport: handler appends each request to `seen`, then answers
    # with a minimal valid stream. Assert on seen[0] (url, headers, json body).
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, content=b"data: [DONE]\n\n")

    messages = [{"role": "user", "content": "hi"}]
    client = GroqClient("secret-key", "the-model", transport=httpx.MockTransport(handler))
    [t async for t in client.stream_chat(messages, 0.3)]

    assert len(seen) == 1
    req = seen[0]
    assert req.method == "POST"
    assert str(req.url) == "https://api.groq.com/openai/v1/chat/completions"
    assert req.headers["authorization"] == "Bearer secret-key"
    payload = json.loads(req.content)
    assert payload["stream"] is True
    assert payload["model"] == "the-model"
    assert payload["messages"] == messages
    assert payload["temperature"] == 0.3
