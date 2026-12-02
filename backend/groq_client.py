"""Thin async client for Groq's OpenAI-compatible API.

Transport-agnostic: no web framework imports. Tests inject an
httpx.MockTransport via `transport`, so nothing here needs the network.

Secrecy rule: the API key lives only in the Authorization header built per
request. It is never placed in an exception message, a log line or a repr,
and httpx exceptions are not chained (`from None`) so nothing derived from
the request can ride along into an error shown to a visitor.
"""
import json
from collections.abc import AsyncIterator

import httpx

BASE_URL = "https://api.groq.com/openai/v1"

# A streaming call has no sensible total deadline (a long answer may take
# minutes), so no overall cap. What must be bounded is *silence*: `read` is the
# max gap between two received chunks, not the response duration. 60s tolerates
# a reasoning model's slow first token yet frees a hung connection.
TIMEOUT = httpx.Timeout(connect=10.0, read=60.0, write=10.0, pool=10.0)


_PARSE_ERRORS = (json.JSONDecodeError, AttributeError, KeyError, TypeError)


def _parse_event(data: str) -> str | None:
    """Token text of one SSE event, or None if it carries none.

    An `error` event on an HTTP 200 stream is an upstream failure and raises.
    The upstream error body is deliberately not put in the message.
    """
    try:
        event = json.loads(data)
        if "error" in event:
            raise GroqError("Groq reported an error mid-stream")
        choices = event.get("choices") or []
        return choices[0].get("delta", {}).get("content") if choices else None
    except _PARSE_ERRORS:
        raise GroqError("Groq sent a malformed stream event") from None


class GroqError(Exception):
    """Upstream failure. `status` is the HTTP status, or None if there was none."""

    def __init__(self, message: str, status: int | None = None):
        super().__init__(message)
        self.status = status


class GroqClient:
    def __init__(
        self,
        api_key: str,
        model: str,
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        self._api_key = api_key
        self._model = model
        self._transport = transport

    def __repr__(self) -> str:
        return f"GroqClient(model={self._model!r})"

    def _http(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            base_url=BASE_URL,
            headers={"Authorization": f"Bearer {self._api_key}"},
            transport=self._transport,
            timeout=TIMEOUT,
        )

    async def stream_chat(
        self, messages: list[dict], temperature: float
    ) -> AsyncIterator[str]:
        payload = {
            "model": self._model,
            "messages": messages,
            "temperature": temperature,
            "stream": True,
        }
        try:
            async with self._http() as http:
                async with http.stream("POST", "/chat/completions", json=payload) as resp:
                    if resp.status_code >= 300:
                        raise GroqError(
                            f"Groq returned HTTP {resp.status_code}", resp.status_code
                        )
                    # aiter_lines buffers across network chunks, so a line
                    # split mid-way is only yielded once complete.
                    async for line in resp.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        data = line[len("data:"):].strip()
                        if data == "[DONE]":
                            return
                        content = _parse_event(data)
                        if content:
                            yield content
        except httpx.HTTPError as exc:
            raise GroqError(f"Groq request failed: {type(exc).__name__}") from None

    async def complete(self, messages: list[dict], temperature: float) -> str:
        return "".join([t async for t in self.stream_chat(messages, temperature)])

    async def list_models(self) -> list[str]:
        try:
            async with self._http() as http:
                resp = await http.get("/models")
        except httpx.HTTPError as exc:
            raise GroqError(f"Groq request failed: {type(exc).__name__}") from None
        if resp.status_code >= 300:
            raise GroqError(f"Groq returned HTTP {resp.status_code}", resp.status_code)
        try:
            return [m["id"] for m in resp.json()["data"]]
        except _PARSE_ERRORS:
            raise GroqError("Groq sent a malformed models response") from None
