import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { loadHistory, saveHistory, clearHistory, loadFeedback, saveFeedback } from "../storage";

const MSGS = [
  { id: "1", role: "user", content: "hi" },
  { id: "2", role: "assistant", content: "hello" },
];

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const throwing = (method) =>
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new Error("denied");
  });

describe("history", () => {
  it("round-trips history", () => {
    saveHistory(MSGS);
    expect(loadHistory()).toEqual(MSGS);
  });

  it("returns [] when nothing is stored", () => {
    expect(loadHistory()).toEqual([]);
  });

  it("returns [] for corrupt JSON instead of throwing", () => {
    window.localStorage.setItem("cwg.history", "{not json");
    expect(loadHistory()).toEqual([]);
  });

  it.each([["[1]"], ["[null]"], ['[{"role":"user"}]'], ['[{"content":"x"}]'], ['["str"]']])(
    "returns [] for malformed elements %s",
    (raw) => {
      window.localStorage.setItem("cwg.history", raw);
      expect(loadHistory()).toEqual([]);
    },
  );

  it("keeps well-formed messages and drops the junk around them", () => {
    window.localStorage.setItem("cwg.history", JSON.stringify([null, MSGS[0], 1, { role: "user" }, MSGS[1]]));
    expect(loadHistory()).toEqual(MSGS);
  });

  it("preserves extra message fields such as incomplete and id", () => {
    // Honesty: `incomplete: true` marks a truncated/superseded answer. If load dropped
    // unknown fields (e.g. rebuilding {role, content}), that answer would reappear after a
    // reload looking finished. Do not "simplify" the filter into a map.
    const msg = { role: "assistant", content: "partial", incomplete: true, id: "abc" };
    saveHistory([msg]);
    expect(loadHistory()).toEqual([msg]);
    expect(loadHistory()[0]).toMatchObject({ incomplete: true, id: "abc" });
  });

  it("returns [] when the stored value is valid JSON but not an array", () => {
    window.localStorage.setItem("cwg.history", '{"a":1}');
    expect(loadHistory()).toEqual([]);
  });

  it("returns [] when localStorage access throws", () => {
    throwing("getItem");
    expect(loadHistory()).toEqual([]);
  });

  it("swallows a quota error on save", () => {
    throwing("setItem");
    expect(() => saveHistory(MSGS)).not.toThrow();
  });

  it("clearHistory removes the key and swallows errors", () => {
    saveHistory(MSGS);
    clearHistory();
    expect(loadHistory()).toEqual([]);
    throwing("removeItem");
    expect(() => clearHistory()).not.toThrow();
  });
});

describe("feedback", () => {
  it("round-trips feedback per message id", () => {
    saveFeedback("a", "up");
    saveFeedback("b", "down");
    expect(loadFeedback()).toEqual({ a: "up", b: "down" });
  });

  it("ignores values other than up/down", () => {
    saveFeedback("a", "up");
    saveFeedback("a", "sideways");
    saveFeedback("b", 5);
    saveFeedback("c", { x: 1 });
    expect(loadFeedback()).toEqual({ a: "up" });
  });

  it("clears an entry when value is null", () => {
    saveFeedback("a", "up");
    saveFeedback("a", null);
    expect(loadFeedback()).toEqual({});
  });

  it("returns {} for corrupt or non-object data", () => {
    window.localStorage.setItem("cwg.feedback", "{nope");
    expect(loadFeedback()).toEqual({});
    window.localStorage.setItem("cwg.feedback", "[1,2]");
    expect(loadFeedback()).toEqual({});
  });

  it("returns {} when access throws and swallows save errors", () => {
    throwing("getItem");
    expect(loadFeedback()).toEqual({});
    expect(() => saveFeedback("a", "up")).not.toThrow();
  });

  it("swallows a quota error on save", () => {
    throwing("setItem");
    expect(() => saveFeedback("a", "up")).not.toThrow();
  });
});

describe("when the localStorage property itself throws (private mode)", () => {
  it("every function returns its safe default", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(loadHistory()).toEqual([]);
    expect(loadFeedback()).toEqual({});
    expect(() => saveHistory(MSGS)).not.toThrow();
    expect(() => clearHistory()).not.toThrow();
    expect(() => saveFeedback("a", "up")).not.toThrow();
  });
});
