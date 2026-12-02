// Resilient localStorage. Every access is wrapped: private-mode browsers throw
// on touching localStorage, a half-written value is invalid JSON, and a full
// quota throws on write. Reads fall back to a safe default; writes are
// best-effort and silent, so the chat always works with empty history.

const HISTORY_KEY = "cwg.history";
const FEEDBACK_KEY = "cwg.feedback";

function readJson(key, fallback, isValid) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null) return fallback;
    const value = JSON.parse(raw);
    return isValid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded / storage unavailable: drop the write silently
  }
}

const isMessage = (m) =>
  m !== null && typeof m === "object" && typeof m.role === "string" && typeof m.content === "string";

// Valid JSON can still be junk from an older version; keep only well-formed messages.
export function loadHistory() {
  return readJson(HISTORY_KEY, [], Array.isArray).filter(isMessage);
}

export function saveHistory(messages) {
  writeJson(HISTORY_KEY, messages);
}

export function clearHistory() {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // nothing to do
  }
}

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// Feedback is a { [messageId]: "up" | "down" } map. A null/undefined value clears the entry.
export function loadFeedback() {
  return readJson(FEEDBACK_KEY, {}, isPlainObject);
}

export function saveFeedback(messageId, value) {
  if (value != null && value !== "up" && value !== "down") return;
  const next = { ...loadFeedback() };
  if (value == null) delete next[messageId];
  else next[messageId] = value;
  writeJson(FEEDBACK_KEY, next);
}
