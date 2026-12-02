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
  return (
    <motion.button
      className="chat-fab"
      onClick={onClick}
      aria-label="Open chat with Gaurav's AI"
      whileTap={{ scale: 0.92 }}
    >
      <span className="chat-fab-pulse" />
      <RobotIcon />
    </motion.button>
  );
}

export default function ChatWidget({ open, onClose, profile }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="chat-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            className="chat-modal"
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.95 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="chat-modal-header">
              <div className="chat-modal-title">
                <span className="chat-modal-dot" />
                Chat with Gaurav's AI
              </div>
              <button className="chat-modal-close" onClick={onClose} aria-label="Close chat">
                ×
              </button>
            </div>
            <div className="chat-modal-body">
              <ChatWindow profile={profile} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
