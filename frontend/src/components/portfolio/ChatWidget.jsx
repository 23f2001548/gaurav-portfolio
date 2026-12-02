import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ChatWindow from "../ChatWindow";

function RobotIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="10" rx="2" />
      <circle cx="12" cy="5" r="2" />
      <line x1="12" y1="7" x2="12" y2="11" />
      <circle cx="8.5" cy="14" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="14" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ChatFAB({ onClick }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const footer = document.querySelector(".pf-footer");
    if (!footer) return;
    const obs = new IntersectionObserver(
      ([entry]) => setHidden(entry.isIntersecting),
      { threshold: 0 }
    );
    obs.observe(footer);
    return () => obs.disconnect();
  }, []);

  return (
    <button
      className={`pf-fab${hidden ? " pf-fab--hidden" : ""}`}
      onClick={onClick}
      aria-label="Open chat"
    >
      <span className="pf-fab-label">Ask me anything</span>
      <RobotIcon />
    </button>
  );
}

export default function ChatWidget({ open, onClose, profile }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="pf-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            className="pf-modal"
            initial={{ opacity: 0, y: 48, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 48, scale: 0.94 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="pf-modal-header">
              <div className="pf-modal-title">
                <span className="pf-modal-dot" />
                Gaurav's AI
              </div>
              <button className="pf-modal-close" onClick={onClose} aria-label="Close">×</button>
            </div>
            <div className="pf-modal-body">
              <ChatWindow profile={profile} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
