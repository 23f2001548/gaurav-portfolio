import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { chatStreamUrl, health, getProfile, postMatch, throwForStatus, ApiError } from "../api";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// A fetch that never answers but honours abort, like a sleeping server.
const hangingFetch = (_url, { signal }) =>
  new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  });

describe("api client", () => {
  it("builds URLs from VITE_API_URL", () => {
    expect(chatStreamUrl()).toBe("https://api.example.test/api/chat");
  });
  it("health() resolves false on non-200 rather than throwing", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });
    await expect(health()).resolves.toBe(false);
  });
  it("getProfile() throws ApiError carrying the status", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await expect(getProfile()).rejects.toMatchObject({ status: 500 });
  });

  it.each([503, 429, 422])("surfaces %i as ApiError with that status", async (status) => {
    fetchMock.mockResolvedValue({ ok: false, status, json: async () => ({ detail: "why" }) });
    const err = await getProfile().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(status);
    expect(err.detail).toBe("why");
  });

  it("throwForStatus() maps a raw response for the chat stream and ignores ok", async () => {
    await expect(throwForStatus({ ok: true })).resolves.toBeUndefined();
    await expect(throwForStatus({ ok: false, status: 429 })).rejects.toMatchObject({ status: 429 });
  });

  it("turns a fetch rejection into ApiError status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(getProfile()).rejects.toMatchObject({ name: "ApiError", status: 0 });
  });

  it("health() resolves false when fetch rejects", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(health()).resolves.toBe(false);
  });

  it("health() resolves false when the probe times out", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(hangingFetch);
    const result = health({ timeoutMs: 5000 });
    await vi.advanceTimersByTimeAsync(5000);
    await expect(result).resolves.toBe(false);
  });

  it("health() resolves true with a caller signal when AbortSignal.any is missing", async () => {
    // Old Safari/Chrome have neither .any nor .timeout; a healthy server must still read as up.
    const Real = AbortSignal;
    vi.stubGlobal("AbortSignal", Object.assign(function () {}, { prototype: Real.prototype }));
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
    const caller = new AbortController();
    await expect(health({ signal: caller.signal })).resolves.toBe(true);
  });

  it("health() resolves false when the caller aborts", async () => {
    fetchMock.mockImplementation(hangingFetch);
    const caller = new AbortController();
    const result = health({ signal: caller.signal });
    caller.abort();
    await expect(result).resolves.toBe(false);
  });

  it("postMatch() POSTs the job description as JSON", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ fit_score: 1 }) });
    await postMatch("a job");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.test/api/match");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ job_description: "a job" });
  });
});
