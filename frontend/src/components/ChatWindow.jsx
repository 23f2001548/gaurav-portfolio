import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useChatStream } from "../hooks/useChatStream.js";
import { nextCoreState } from "../state/coreState.js";
import { clearHistory, loadFeedback, loadHistory, saveFeedback, saveHistory } from "../lib/storage.js";
import ChatInput from "./ChatInput.jsx";
import ConfirmDialog from "./ConfirmDialog.jsx";
import CoreOrb from "./CoreOrb.jsx";
import ErrorBanner from "./ErrorBanner.jsx";
import MessageBubble from "./MessageBubble.jsx";
import SuggestedQuestions from "./SuggestedQuestions.jsx";
import TypingIndicator from "./TypingIndicator.jsx";
import "../styles/chat.css";

const NEAR_BOTTOM_PX = 48;
function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
// Messages carry no id, so feedback is keyed by position plus a content hash:
// a regenerated reply at the same position gets a fresh id.
const feedbackId = (index, content) => `${index}:${hash(content)}`;

const isValidMessage = (m) =>
  m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string";

/**
 * The composed chat surface. `profile` is the loaded profile, or null/undefined
 * while it is loading or unavailable: the orb and suggested questions render
 * either way, and the profile only supplies the greeting's name.
 * `onCoreStateChange(state)` reports the orb's visual state to the shell.
 */
export default function ChatWindow({ profile, onCoreStateChange }) {
  const { messages, setMessages, send, stop, status, error } = useChatStream();
  const [core, setCore] = useState("idle");
  const [feedback, setFeedback] = useState(() => loadFeedback());
  const [confirming, setConfirming] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const logRef = useRef(null);
  const pinned = useRef(true);
  const composerWrap = useRef(null);
  const clearTrigger = useRef(null);

  const inFlight = status === "thinking" || status === "speaking";
  const dispatchCore = useCallback((event) => setCore((c) => nextCoreState(c, event)), []);

  // Restore saved history once.
  useEffect(() => {
    const saved = loadHistory().filter(isValidMessage);
    if (saved.length) setMessages(saved);
  }, [setMessages]);

  // Persist settled conversations (not mid-stream). Empty is skipped so the
  // mount-time empty list cannot overwrite what the effect above just restored;
  // clearing removes the key explicitly.
  useEffect(() => {
    if (inFlight || messages.length === 0) return;
    saveHistory(messages.filter((m) => m.role === "user" || m.content));
  }, [messages, inFlight]);

  // Orb state: derived from the hook's transitions (status describes the
  // request; the core state is the visual machine).
  const prevStatus = useRef(status);
  useEffect(() => {
    if (status === "speaking") dispatchCore("FIRST_TOKEN");
    else if (status === "idle") dispatchCore("DONE");
    else if (status === "error") dispatchCore("ABORT");

    const was = prevStatus.current;
    prevStatus.current = status;
    if (status === "thinking") setAnnouncement("Thinking");
    else if (status === "speaking") setAnnouncement("Answering");
    else if (status === "error") setAnnouncement("The answer did not finish");
    else if (was === "speaking" || was === "thinking") setAnnouncement("Answer complete");
  }, [status, dispatchCore]);

  useEffect(() => {
    onCoreStateChange?.(core);
  }, [core, onCoreStateChange]);

  // Follow the stream unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = logRef.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const onScroll = () => {
    const el = logRef.current;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    pinned.current = atBottom;
    setShowJump(!atBottom);
  };

  const jumpToLatest = () => {
    const el = logRef.current;
    el.scrollTop = el.scrollHeight;
    pinned.current = true;
    setShowJump(false);
  };

  // Every send goes through here. A send while an answer is in flight makes the
  // hook abort and flag the old one; the orb restarts its cycle to match.
  const submit = (text) => {
    if (inFlight) dispatchCore("ABORT");
    dispatchCore("SEND");
    pinned.current = true;
    send(text);
  };

  // Intent, not accident: the orb shows `listening` only while idle. Typing
  // during a stream leaves thinking/speaking untouched (the machine ignores
  // TYPE there), and when an answer finishes the orb returns to idle even if a
  // draft is waiting; the next keystroke makes it listening again. Do not
  // "fix" this by tracking the draft in the orb state.
  const onDraftChange = (value) => {
    if (value.trim()) dispatchCore("TYPE");
    else setCore((c) => (c === "listening" ? nextCoreState(c, "ABORT") : c));
  };

  const onStop = () => {
    stop();
    dispatchCore("ABORT");
  };

  // Redo the turn that begins at messages[userIndex]. History is rewound past
  // that user message (and everything after it) before send() re-adds it, so
  // the question goes out exactly once. This also covers the post-HTTP-failure
  // case, where the failed user message is still in the list.
  const redoTurn = (userIndex) => {
    const text = messages[userIndex].content;
    setMessages(messages.slice(0, userIndex));
    submit(text);
  };

  const lastUserIndex = () => messages.map((m) => m.role).lastIndexOf("user");

  const regenerate = (assistantIndex) => {
    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (messages[i].role === "user") return redoTurn(i);
    }
  };

  const retry = () => {
    const i = lastUserIndex();
    if (i >= 0) redoTurn(i);
  };

  const rate = (id, value) => {
    const next = feedback[id] === value ? null : value;
    saveFeedback(id, next);
    setFeedback(loadFeedback());
  };

  const closeConfirm = (returnFocusTo) => {
    setConfirming(false);
    queueMicrotask(() => returnFocusTo?.current?.focus());
  };

  const clearChat = () => {
    stop();
    setMessages([]);
    clearHistory();
    for (const id of Object.keys(loadFeedback())) saveFeedback(id, null);
    setFeedback({});
    dispatchCore("ABORT");
    setConfirming(false);
    queueMicrotask(() => composerWrap.current?.querySelector("textarea")?.focus());
  };

  const empty = messages.length === 0;
  const lastIndex = messages.length - 1;
  const name = profile?.name;
  const orb = <CoreOrb state={core} size={empty ? "lg" : "sm"} />;

  return (
    <section className="chat" aria-label="Chat">
      <header className="chat__header">
        {!empty && orb}
        {!empty && (
          <button
            ref={clearTrigger}
            type="button"
            className="text-button chat__clear"
            onClick={() => setConfirming(true)}
          >
            Clear chat
          </button>
        )}
      </header>

      {confirming && (
        <ConfirmDialog onCancel={() => closeConfirm(clearTrigger)} onConfirm={clearChat} />
      )}

      <div className="chat__body">
        <div ref={logRef} className="chat__log" role="log" aria-live="off" aria-label="Conversation" onScroll={onScroll}>
          {empty ? (
            <div className="empty">
              {orb}
              <h2 className="empty__title">
                {name ? `Ask anything about ${name}` : "Ask anything about this candidate"}
              </h2>
              <p className="empty__sub text-secondary">
                {profile?.headline ? `${profile.headline}. ` : ""}Answers are drawn from a verified profile.
              </p>
              <SuggestedQuestions onSelect={submit} />
            </div>
          ) : (
            messages.map((m, i) => {
              const isLast = i === lastIndex;
              if (m.role === "assistant" && !m.content) {
                return isLast && status === "thinking" ? <TypingIndicator key={i} /> : null;
              }
              const streaming = isLast && m.role === "assistant" && inFlight;
              const canRegenerate = isLast && m.role === "assistant" && !inFlight;
              const id = feedbackId(i, m.content);
              return (
                <MessageBubble
                  key={i}
                  message={m}
                  streaming={streaming}
                  orbState={streaming ? core : "idle"}
                  onRegenerate={canRegenerate ? () => regenerate(i) : undefined}
                  feedback={feedback[id]}
                  onFeedback={m.role === "assistant" ? (v) => rate(id, v) : undefined}
                />
              );
            })
          )}
        </div>
        {showJump && (
          <button type="button" className="jump" onClick={jumpToLatest}>
            Jump to latest
          </button>
        )}
      </div>

      {status === "error" && error && <ErrorBanner error={error} onRetry={retry} />}

      <div className="visually-hidden" role="status">
        {announcement}
      </div>

      <div ref={composerWrap}>
        <ChatInput onSend={submit} onStop={onStop} streaming={inFlight} onDraftChange={onDraftChange} />
      </div>
    </section>
  );
}
