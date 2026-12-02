import { describe, it, expect } from "vitest";
import { createSSEParser } from "../sse.js";

const frame = (obj) => `data: ${JSON.stringify(obj)}\n\n`;

describe("createSSEParser", () => {
  it("reassembles an event split across chunk boundaries", () => {
    const p = createSSEParser();
    expect(p.push('data: {"tok')).toEqual([]);
    expect(p.push('en": "hi"}\n\n')).toEqual([{ type: "token", value: "hi" }]);
  });

  it("reassembles when the blank-line terminator itself is split", () => {
    const p = createSSEParser();
    expect(p.push('data: {"token": "a"}\n')).toEqual([]);
    expect(p.push("\n")).toEqual([{ type: "token", value: "a" }]);
  });

  it("preserves newlines inside a token payload", () => {
    const p = createSSEParser();
    expect(p.push('data: {"token": "- a\\n- b"}\n\n')[0].value).toBe("- a\n- b");
  });

  it("round-trips newline, literal data:, leading space and em dash byte-for-byte", () => {
    const token = " - data: x\n\n— y ";
    const events = createSSEParser().push(frame({ token }));
    expect(events).toEqual([{ type: "token", value: token }]);
  });

  it("emits several events from one chunk, in order", () => {
    const events = createSSEParser().push(
      frame({ token: "a" }) + frame({ token: "b" }) + "data: [DONE]\n\n",
    );
    expect(events).toEqual([
      { type: "token", value: "a" },
      { type: "token", value: "b" },
      { type: "done" },
    ]);
  });

  it("ignores keepalive comment lines", () => {
    expect(createSSEParser().push(": ping\n\n")).toEqual([]);
  });

  it("emits done on [DONE]", () => {
    expect(createSSEParser().push("data: [DONE]\n\n")).toEqual([{ type: "done" }]);
  });

  it("emits error for an error payload", () => {
    expect(createSSEParser().push('data: {"error": "rate limited"}\n\n')).toEqual([
      { type: "error", value: "rate limited" },
    ]);
  });

  it("accepts CRLF frame separators", () => {
    expect(createSSEParser().push('data: {"token": "x"}\r\n\r\n')).toEqual([
      { type: "token", value: "x" },
    ]);
  });

  it("skips a malformed frame without losing the ones after it", () => {
    const events = createSSEParser().push("data: {oops\n\n" + frame({ token: "ok" }));
    expect(events).toEqual([{ type: "token", value: "ok" }]);
  });
});
