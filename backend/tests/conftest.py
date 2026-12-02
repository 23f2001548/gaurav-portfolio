"""Shared fixtures. Every test that touches the LLM provider uses these;
none may reach the real network."""
import json

import httpx
import pytest


def sse_body(tokens: list[str]) -> bytes:
    """An OpenAI-style streaming body: one `data:` event per token, then [DONE]."""
    events = [
        "data: " + json.dumps({"choices": [{"delta": {"content": tok}}]}) + "\n\n"
        for tok in tokens
    ]
    events.append("data: [DONE]\n\n")
    return "".join(events).encode()


@pytest.fixture
def stub_transport():
    """stub_transport(tokens) -> MockTransport that streams `tokens` as SSE."""

    def make(tokens: list[str]) -> httpx.MockTransport:
        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(
                200,
                headers={"content-type": "text/event-stream"},
                content=sse_body(tokens),
            )

        return httpx.MockTransport(handler)

    return make


@pytest.fixture
def error_transport():
    """error_transport(status) -> MockTransport that always answers `status`."""

    def make(status: int) -> httpx.MockTransport:
        return httpx.MockTransport(
            lambda request: httpx.Response(status, json={"error": {"message": "stub"}})
        )

    return make
