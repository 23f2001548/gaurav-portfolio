import { describe, it, expect } from "vitest";
import { CORE_STATES, nextCoreState } from "../coreState";

describe("nextCoreState", () => {
  it("exposes the four visual states", () => {
    expect(CORE_STATES).toEqual(["idle", "listening", "thinking", "speaking"]);
  });

  it("goes idle -> listening on TYPE, listening -> thinking on SEND", () => {
    expect(nextCoreState("idle", "TYPE")).toBe("listening");
    expect(nextCoreState("listening", "TYPE")).toBe("listening");
    expect(nextCoreState("listening", "SEND")).toBe("thinking");
  });

  it("allows SEND straight from idle (a suggestion chip sends without typing)", () => {
    expect(nextCoreState("idle", "SEND")).toBe("thinking");
  });

  it("thinking -> speaking on FIRST_TOKEN, speaking -> idle on DONE", () => {
    expect(nextCoreState("thinking", "FIRST_TOKEN")).toBe("speaking");
    expect(nextCoreState("speaking", "DONE")).toBe("idle");
  });

  it("returns thinking to idle on DONE when the stream ended with no tokens", () => {
    expect(nextCoreState("thinking", "DONE")).toBe("idle");
  });

  it("returns to idle from any state on ABORT", () => {
    for (const s of CORE_STATES) expect(nextCoreState(s, "ABORT")).toBe("idle");
  });

  it("ignores illegal events instead of throwing", () => {
    expect(nextCoreState("idle", "FIRST_TOKEN")).toBe("idle");
    expect(nextCoreState("thinking", "TYPE")).toBe("thinking");
    expect(nextCoreState("speaking", "SEND")).toBe("speaking");
    expect(nextCoreState("idle", "NOPE")).toBe("idle");
    expect(nextCoreState("bogus", "TYPE")).toBe("bogus");
  });

  it("does not return inherited Object.prototype members", () => {
    expect(nextCoreState("idle", "toString")).toBe("idle");
    expect(nextCoreState("idle", "constructor")).toBe("idle");
    expect(nextCoreState("constructor", "TYPE")).toBe("constructor");
  });
});
