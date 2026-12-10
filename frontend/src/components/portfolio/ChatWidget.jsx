import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ChatWindow from "../ChatWindow";

function NeuralNodeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="5" cy="7" r="2.2" />
      <circle cx="5" cy="17" r="2.2" />
      <circle cx="19" cy="12" r="2.5" />
      <line x1="7.1" y1="7.9" x2="16.6" y2="11.3" />
      <line x1="7.1" y1="16.1" x2="16.6" y2="12.7" />
    </svg>
  );
}

function ExpandIcon({ expanded }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {expanded ? (
        <>
          <polyline points="4 14 10 14 10 20" />
          <polyline points="20 10 14 10 14 4" />
          <line x1="14" y1="10" x2="21" y2="3" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </>
      ) : (
        <>
          <polyline points="15 3 21 3 21 9" />
          <polyline points="9 21 3 21 3 15" />
          <line x1="21" y1="3" x2="14" y2="10" />
          <line x1="3" y1="21" x2="10" y2="14" />
        </>
      )}
    </svg>
  );
}

export function ChatFAB({ onClick }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const footer = document.querySelector(".pf-footer");
    if (!footer || typeof IntersectionObserver === "undefined") return undefined;
    const obs = new IntersectionObserver(
      ([entry]) => setHidden(entry.isIntersecting),
      { threshold: 0 }
    );
    obs.observe(footer);
    return () => obs.disconnect();
  }, []);

  return (
    <button
      type="button"
      className={`pf-fab${hidden ? " pf-fab--hidden" : ""}`}
      onClick={onClick}
      aria-label="Open AI recruiter assistant"
    >
      <span className="pf-fab-label">Ask Gaurav&apos;s AI</span>
      <NeuralNodeIcon />
    </button>
  );
}

export default function ChatWidget({ open, onClose, profile }) {
  const [expanded, setExpanded] = useState(false);
  const [coreState, setCoreState] = useState("idle");
  const bodyRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    const timer = setTimeout(() => {
      bodyRef.current?.querySelector("textarea")?.focus();
    }, 80);

    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, [open, onClose]);

  const statusText =
    coreState === "thinking"
      ? "Thinking..."
      : coreState === "speaking"
        ? "Streaming..."
        : "Kernel Ready";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pf-modal-overlay"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className={`pf-modal${expanded ? " pf-modal--expanded" : ""}`}
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label="Gaurav's AI Assistant"
            initial={{ opacity: 0, y: 36, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.96 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="pf-modal-header">
              <div className="pf-modal-title">
                <span
                  className={`pf-modal-dot${coreState === "thinking" || coreState === "speaking" ? " is-active" : ""}`}
                  aria-hidden="true"
                />
                <span>Gaurav&apos;s AI · {statusText}</span>
              </div>

              <div className="pf-modal-header-actions">
                <button
                  type="button"
                  className="pf-modal-expand"
                  onClick={() => setExpanded((v) => !v)}
                  aria-label={expanded ? "Compact chat window" : "Expand chat window"}
                  aria-pressed={expanded}
                  title={expanded ? "Compact view" : "Expand view"}
                >
                  <ExpandIcon expanded={expanded} />
                </button>
                <button
                  type="button"
                  className="pf-modal-close"
                  onClick={onClose}
                  aria-label="Close chat"
                >
                  ×
                </button>
              </div>
            </div>
            <div ref={bodyRef} className="pf-modal-body" data-lenis-prevent>
              <ChatWindow profile={profile} onCoreStateChange={setCoreState} />
              <div className="pf-modal-hint" aria-hidden="true">
                <span>Enter to send · Shift+Enter for newline · Esc to close</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
