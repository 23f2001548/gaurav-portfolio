import { useLayoutEffect, useRef, useState } from "react";

// Mirrors the backend's per-message cap (MAX_MESSAGE_CHARS), so a 422 for
// length is nearly unreachable from the UI.
export const MAX_MESSAGE_CHARS = 4000;
const COUNTER_FROM = 3500;
const MAX_HEIGHT_PX = 200;

const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);
const StopIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </svg>
);

/**
 * The composer. Enter sends, Shift+Enter inserts a newline. While `streaming`
 * the same button becomes Stop (one element, so keyboard focus survives the
 * swap); Enter still sends, which supersedes the in-flight answer.
 */
export default function ChatInput({ onSend, onStop, streaming, onDraftChange }) {
  const [text, setText] = useState("");
  const ref = useRef(null);
  const canSend = text.trim().length > 0;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [text]);

  const change = (value) => {
    setText(value);
    onDraftChange?.(value);
  };

  const submit = () => {
    if (!canSend) return;
    const value = text.trim();
    onSend(value);
    change("");
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent?.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="composer">
      <textarea
        ref={ref}
        className="composer__field"
        aria-label="Ask about Gaurav"
        placeholder="Ask a question"
        rows={1}
        maxLength={MAX_MESSAGE_CHARS}
        value={text}
        onChange={(e) => change(e.target.value)}
        onKeyDown={onKeyDown}
        aria-describedby={text.length >= COUNTER_FROM ? "composer-count" : undefined}
      />
      {text.length >= COUNTER_FROM && (
        <span id="composer-count" className="composer__count mono">
          {text.length.toLocaleString("en-US")} / {MAX_MESSAGE_CHARS.toLocaleString("en-US")}
        </span>
      )}
      <button
        type="button"
        className={`send ${streaming ? "send--stop" : ""}`}
        aria-label={streaming ? "Stop" : "Send"}
        disabled={!streaming && !canSend}
        onClick={streaming ? onStop : submit}
      >
        {streaming ? <StopIcon /> : <SendIcon />}
      </button>
    </div>
  );
}
