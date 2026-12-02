import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useChatStream } from "../useChatStream.js";

const enc = new TextEncoder();
const frame = (obj) => `data: ${JSON.stringify(obj)}\n\n`;
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** A controllable SSE response. Aborting the request errors the body like fetch does. */
function mockStream() {
  let ctrl;
  const body = new ReadableStream({ start: (c) => (ctrl = c) });
  const s = {
    response: new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }),
    push: async (text) => {
      try {
        ctrl.enqueue(enc.encode(text));
      } catch {
        /* stream already errored by an abort */
      }
      await tick();
    },
    pushBytes: async (bytes) => {
      ctrl.enqueue(bytes);
      await tick();
    },
    close: () => {
      try {
        ctrl.close();
      } catch {
        /* the hook already cancelled the stream after [DONE] */
      }
    },
    attach(signal) {
      signal?.addEventListener("abort", () => {
        try {
          ctrl.error(new DOMException("Aborted", "AbortError"));
        } catch {
          /* already closed */
        }
      });
      return s.response;
    },
  };
  return s;
}

/**
 * A hand-driven reader: read() stays pending until the test resolves it, so a
 * read can be made to resolve AFTER the request was aborted (the real race).
 */
function manualStream() {
  let pending = null;
  const reader = {
    read: () => new Promise((resolve) => (pending = resolve)),
    cancel: () => Promise.resolve(),
    releaseLock: () => {},
  };
  return {
    response: { ok: true, status: 200, body: { getReader: () => reader } },
    resolveRead: async (text) => {
      while (!pending) await tick();
      const resolve = pending;
      pending = null;
      resolve({ done: false, value: enc.encode(text) });
      await tick();
    },
  };
}
function nextManual() {
  const m = manualStream();
  fetchMock.mockResolvedValueOnce(m.response);
  return m;
}

let fetchMock;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function nextStream() {
  const s = mockStream();
  fetchMock.mockImplementationOnce((_url, init) => Promise.resolve(s.attach(init.signal)));
  return s;
}

const last = (r) => r.current.messages.at(-1);

describe("useChatStream", () => {
  it("appends tokens to the assistant message as they arrive", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hello"));
    await act(() => s.push(frame({ token: "Hel" })));
    expect(last(result)).toMatchObject({ role: "assistant", content: "Hel" });
    await act(() => s.push(frame({ token: "lo\n- a" })));
    expect(last(result).content).toBe("Hello\n- a");
    await act(() => s.push("data: [DONE]\n\n"));
    s.close();
    await waitFor(() => expect(result.current.status).toBe("idle"));
    expect(result.current.messages[0]).toEqual({ role: "user", content: "hello" });
  });

  it("moves status idle -> thinking -> speaking -> idle", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    expect(result.current.status).toBe("idle");
    act(() => void result.current.send("hi"));
    expect(result.current.status).toBe("thinking");
    await act(() => s.push(": ping\n\n"));
    expect(result.current.status).toBe("thinking");
    await act(() => s.push(frame({ token: "a" })));
    expect(result.current.status).toBe("speaking");
    await act(() => s.push("data: [DONE]\n\n"));
    s.close();
    await waitFor(() => expect(result.current.status).toBe("idle"));
    expect(result.current.error).toBeNull();
  });

  it("surfaces an error event without losing prior tokens", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    await act(() => s.push(frame({ token: "partial" })));
    await act(() => s.push(frame({ error: "The AI service hit a problem." })));
    await act(() => s.push("data: [DONE]\n\n"));
    s.close();
    await act(() => tick(5));
    // [DONE] after an error must not flip the status back to idle.
    expect(result.current.status).toBe("error");
    expect(last(result).content).toBe("partial");
    expect(last(result).incomplete).toBe(true);
    expect(result.current.error).toMatchObject({
      kind: "stream",
      message: "The AI service hit a problem.",
    });
  });

  it("stop() aborts the request and leaves status idle", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    await act(() => s.push(frame({ token: "abc" })));
    const signal = fetchMock.mock.calls[0][1].signal;
    expect(signal.aborted).toBe(false);
    act(() => result.current.stop());
    expect(signal.aborted).toBe(true);
    expect(result.current.status).toBe("idle");
    await act(() => tick(10));
    expect(result.current.status).toBe("idle");
    expect(result.current.error).toBeNull();
    expect(last(result).content).toBe("abc");
    expect(last(result).incomplete).toBeUndefined();
  });

  it("sends the full history plus job_description in the request body", async () => {
    const s1 = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("first", { jobDescription: "JD text" }));
    await act(() => s1.push(frame({ token: "A1" }) + "data: [DONE]\n\n"));
    s1.close();
    await waitFor(() => expect(result.current.status).toBe("idle"));

    const s2 = nextStream();
    act(() => void result.current.send("second", { jobDescription: "JD text" }));
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://api.example.test/api/chat");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({
      messages: [
        { role: "user", content: "first" },
        { role: "assistant", content: "A1" },
        { role: "user", content: "second" },
      ],
      job_description: "JD text",
    });
    await act(() => s2.push("data: [DONE]\n\n"));
    s2.close();
  });

  it("omits job_description when none is given", () => {
    nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      messages: [{ role: "user", content: "hi" }],
    });
    act(() => result.current.stop());
  });

  it("a second send() aborts the first stream and the two never interleave", async () => {
    const s1 = nextStream();
    const s2 = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("one"));
    await act(() => s1.push(frame({ token: "OLD" })));
    const signal1 = fetchMock.mock.calls[0][1].signal;
    act(() => void result.current.send("two"));
    expect(signal1.aborted).toBe(true);
    // Late bytes from the dead stream must not land anywhere.
    await act(() => s1.push(frame({ token: "LATE" })));
    await act(() => s2.push(frame({ token: "NEW" })));
    const assistants = result.current.messages.filter((m) => m.role === "assistant");
    expect(assistants.map((m) => m.content)).toEqual(["OLD", "NEW"]);
    expect(result.current.status).toBe("speaking");
    await act(() => s2.push("data: [DONE]\n\n"));
    s2.close();
    await waitFor(() => expect(result.current.status).toBe("idle"));
    expect(result.current.error).toBeNull();
  });

  it("a stream that ends without [DONE] keeps the text, flags it incomplete and errors", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    await act(() => s.push(frame({ token: "half an ans" })));
    s.close();
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(last(result)).toMatchObject({ content: "half an ans", incomplete: true });
    expect(result.current.error.kind).toBe("truncated");
  });

  it.each([503, 429, 422, 413])(
    "surfaces HTTP %i as a distinguishable error status",
    async (code) => {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "nope" }), { status: code }),
      );
      const { result } = renderHook(() => useChatStream());
      await act(() => result.current.send("hi"));
      expect(result.current.status).toBe("error");
      expect(result.current.error).toMatchObject({ kind: "http", status: code });
      // user message is kept so it can be retried; no empty assistant shell is left
      expect(result.current.messages).toEqual([{ role: "user", content: "hi" }]);
    },
  );

  it("reports a network failure as status 0", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useChatStream());
    await act(() => result.current.send("hi"));
    expect(result.current.error).toMatchObject({ kind: "http", status: 0 });
  });

  it("exposes setMessages so a caller can rewind history before send()", async () => {
    const s1 = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("q1"));
    await act(() => s1.push(frame({ token: "a1" }) + "data: [DONE]\n\n"));
    s1.close();
    await waitFor(() => expect(result.current.status).toBe("idle"));

    nextStream();
    act(() => {
      result.current.setMessages([]);
      void result.current.send("q1");
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).messages).toEqual([
      { role: "user", content: "q1" },
    ]);
    act(() => result.current.stop());
  });

  it("aborts the in-flight request on unmount", async () => {
    const s = nextStream();
    const { result, unmount } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    await act(() => s.push(frame({ token: "x" })));
    const signal = fetchMock.mock.calls[0][1].signal;
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it("decodes a multi-byte character split across network chunks", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    const emDash = String.fromCharCode(0x2014);
    const bytes = enc.encode(frame({ token: emDash }));
    const n = bytes.indexOf(0xe2) + 1; // lands inside the 3-byte em dash
    await act(async () => {
      await s.pushBytes(bytes.slice(0, n));
      await s.pushBytes(bytes.slice(n));
    });
    expect(last(result).content).toBe(emDash);
  });

  it("drops a read that resolves after the stream was superseded", async () => {
    const m1 = nextManual();
    const m2 = nextManual();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("one"));
    await act(() => m1.resolveRead(frame({ token: "OLD" })));
    act(() => void result.current.send("two"));
    // The first reader's pending read now resolves with late data.
    await act(() => m1.resolveRead(frame({ token: "LATE" })));
    await act(() => m2.resolveRead(frame({ token: "NEW" })));
    const assistants = result.current.messages.filter((m) => m.role === "assistant");
    expect(assistants.map((m) => m.content)).toEqual(["OLD", "NEW"]);
    expect(JSON.stringify(result.current.messages)).not.toContain("LATE");
    act(() => result.current.stop());
  });

  it("flags a superseded partial answer incomplete but still sends it as history", async () => {
    const s1 = nextStream();
    nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("one"));
    await act(() => s1.push(frame({ token: "half" })));
    act(() => void result.current.send("two"));
    expect(result.current.messages[1]).toMatchObject({ content: "half", incomplete: true });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).messages).toEqual([
      { role: "user", content: "one" },
      { role: "assistant", content: "half" },
      { role: "user", content: "two" },
    ]);
    act(() => result.current.stop());
  });

  it("finishes on [DONE] without waiting for the connection to close", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    await act(() => s.push(frame({ token: "ok" }) + "data: [DONE]" + String.fromCharCode(10, 10)));
    // s.close() is never called: a proxy is holding the connection open.
    expect(result.current.status).toBe("idle");
    expect(result.current.error).toBeNull();
  });

  it("fails loudly if the list no longer ends in an assistant message", async () => {
    const s = nextStream();
    const { result } = renderHook(() => useChatStream());
    act(() => void result.current.send("hi"));
    await act(() => s.push(frame({ token: "a" })));
    act(() => result.current.setMessages([{ role: "user", content: "hi" }]));
    await act(() => s.push(frame({ token: "b" })));
    expect(result.current.messages).toEqual([{ role: "user", content: "hi" }]);
    expect(result.current.status).toBe("error");
    expect(result.current.error.message).toMatch(/conversation changed/);
  });

  it("reports a response with no body as its own error, not as truncated", async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, body: null });
    const { result } = renderHook(() => useChatStream());
    await act(() => result.current.send("hi"));
    expect(result.current.status).toBe("error");
    expect(result.current.error.kind).not.toBe("truncated");
    expect(result.current.error.message).toMatch(/without an answer stream/);
  });
});
