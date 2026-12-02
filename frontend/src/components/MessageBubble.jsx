import { memo, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import CoreOrb from "./CoreOrb.jsx";

const COPIED_MS = 1500;

/**
 * The value to render while `active` (streaming): it follows `value` at most
 * once per animation frame, so a long answer is not re-parsed per token.
 *
 * The trailing update cannot be lost, for two independent reasons:
 *  1. the frame callback reads the LATEST value from a ref when it fires, not
 *     the value that scheduled it, and every value change while no frame is
 *     pending schedules a new one;
 *  2. once `active` ends the hook returns `value` directly, so the final text
 *     is rendered synchronously whether or not any frame ever fires (hidden
 *     tab, test environment).
 */
function useFrameThrottled(value, active) {
  const [shown, setShown] = useState(value);
  const latest = useRef(value);
  const frame = useRef(0);
  latest.current = value;

  useEffect(() => {
    if (!active || frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      setShown(latest.current);
    });
  }, [value, active]);

  useEffect(
    () => () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      // Reset, or StrictMode's simulated unmount leaves a stale non-zero id
      // and the re-run effect never schedules another frame.
      frame.current = 0;
    },
    [],
  );

  return active ? shown : value;
}

const markdownComponents = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
};

// memo: re-parse only when the (throttled) text actually changes.
const Markdown = memo(function Markdown({ text }) {
  return <ReactMarkdown components={markdownComponents}>{text}</ReactMarkdown>;
});

const Icon = ({ children }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const CopyIcon = () => (
  <Icon>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h9" />
  </Icon>
);
const TickIcon = () => (
  <Icon>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);
const RegenIcon = () => (
  <Icon>
    <path d="M20 11a8 8 0 1 0-2.3 5.7" />
    <path d="M20 4v7h-7" />
  </Icon>
);
const ThumbUpIcon = ({ filled }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h6a2 2 0 0 1 2 2l-1.5 7a2 2 0 0 1-2 1.5H7" />
  </svg>
);
const ThumbDownIcon = ({ filled }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-2-2v-4H5a2 2 0 0 1-2-2l1.5-7A2 2 0 0 1 6.5 4H17" />
  </svg>
);

function Actions({ message, onRegenerate, feedback, onFeedback }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
    } catch {
      return; // no clipboard access: show nothing rather than a false tick
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  return (
    <div className="actions">
      <button type="button" className="action" aria-label={copied ? "Copied" : "Copy response"} onClick={copy}>
        {copied ? <TickIcon /> : <CopyIcon />}
      </button>
      {onRegenerate && (
        <button type="button" className="action" aria-label="Regenerate response" onClick={onRegenerate}>
          <RegenIcon />
        </button>
      )}
      {onFeedback && (
        <>
          <button type="button" className="action" aria-label="Good response" aria-pressed={feedback === "up"} onClick={() => onFeedback("up")}>
            <ThumbUpIcon filled={feedback === "up"} />
          </button>
          <button type="button" className="action" aria-label="Poor response" aria-pressed={feedback === "down"} onClick={() => onFeedback("down")}>
            <ThumbDownIcon filled={feedback === "down"} />
          </button>
        </>
      )}
    </div>
  );
}

/**
 * One message. User turns are plain text on the gradient; assistant turns are
 * glass, rendered as Markdown. An assistant message flagged `incomplete` is
 * visibly marked (dashed border plus a text note, not colour alone): a cut-off
 * answer must never read as a finished claim.
 */
export default function MessageBubble({
  message,
  streaming = false,
  orbState = "idle",
  onRegenerate,
  feedback,
  onFeedback,
}) {
  const content = useFrameThrottled(message.content, streaming && message.role === "assistant");

  if (message.role === "user") {
    return (
      <div className="msg msg--user">
        <div className="bubble bubble--user" data-testid="user-message">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="msg msg--assistant">
      <CoreOrb size="avatar" state={orbState} testId="avatar-orb" />
      <div className="msg__col">
        <div
          className="bubble bubble--assistant"
          data-testid="assistant-message"
          data-incomplete={message.incomplete ? "true" : undefined}
        >
          <div className={`md ${streaming ? "md--streaming" : ""}`}>
            <Markdown text={content} />
          </div>
          {message.incomplete && (
            <p className="incomplete-note" data-testid="incomplete-note">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 8v5M12 17h.01" />
                <circle cx="12" cy="12" r="9" />
              </svg>
              This answer was cut off before it finished.
            </p>
          )}
        </div>
        {!streaming && (
          <Actions message={message} onRegenerate={onRegenerate} feedback={feedback} onFeedback={onFeedback} />
        )}
      </div>
    </div>
  );
}
