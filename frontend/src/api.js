// The only module that knows the backend's URL shape.

export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

/**
 * Error for any non-2xx response. `status` is the HTTP status so callers can
 * render a distinct state for each: 503 (server has no LLM key yet),
 * 429 (rate limited), 422 (input cap exceeded). `status` is 0 for a network
 * failure (fetch rejected: offline, DNS, CORS, aborted).
 */
export class ApiError extends Error {
  constructor(status, message, detail) {
    super(message ?? `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/**
 * Throws ApiError for any non-2xx response, carrying the HTTP status and the
 * FastAPI `detail` when the body has one. Exported so the chat-stream
 * consumer, which calls fetch itself, maps 503/429/422 the same way.
 */
export async function throwForStatus(res) {
  if (res.ok) return;
  let detail;
  try {
    detail = (await res.json())?.detail;
  } catch {
    /* body was not JSON; status alone is enough */
  }
  throw new ApiError(res.status, undefined, detail);
}

async function request(path, init) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, init);
  } catch (err) {
    throw new ApiError(0, err?.message || "Network error");
  }
  await throwForStatus(res);
  return res.json();
}

/**
 * One probe of GET /health. Resolves true only on a 200; false on any non-200,
 * network error or timeout. Never throws.
 *
 * It is a single attempt on purpose. A free-tier instance asleep for hours
 * takes ~50s to wake, during which the connection hangs or a proxy answers
 * 502/503. The caller owns the policy: probe repeatedly with a short
 * `timeoutMs`, and call it "waking" while the total elapsed time is inside
 * its own budget (about 90s) and "down" once the budget is spent. A probe
 * cannot tell those apart, because one failed probe means the same thing in
 * both. `signal` lets the caller cancel the whole wait (e.g. on unmount).
 *
 * Deliberately avoids AbortSignal.any / AbortSignal.timeout, which are missing
 * on older Safari and Chrome and would make this return false forever.
 */
export async function health({ timeoutMs = 10_000, signal } = {}) {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(onAbort, timeoutMs);
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export const getProfile = () => request("/api/profile");

export const postMatch = (jobDescription) =>
  request("/api/match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ job_description: jobDescription }),
  });

// The chat endpoint streams SSE over POST, so the stream consumer (a later
// task) calls fetch itself; this only supplies the URL.
export const chatStreamUrl = () => `${API_BASE}/api/chat`;
