import { useEffect, useRef } from "react";

/**
 * Inline, non-modal confirmation (no focus trap). Focus starts on Cancel, the
 * safe choice; Escape cancels. The parent returns focus to its trigger.
 */
export default function ConfirmDialog({ onCancel, onConfirm }) {
  const cancelButton = useRef(null);
  useEffect(() => {
    cancelButton.current?.focus();
  }, []);

  return (
    <div
      className="confirm"
      role="alertdialog"
      aria-labelledby="clear-title"
      aria-describedby="clear-desc"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <p id="clear-title" className="confirm__title">Clear this conversation?</p>
      <p id="clear-desc" className="confirm__desc text-secondary">
        This removes the messages saved in this browser. It cannot be undone.
      </p>
      <div className="confirm__buttons">
        <button ref={cancelButton} type="button" className="text-button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="text-button text-button--danger" onClick={onConfirm}>
          Clear
        </button>
      </div>
    </div>
  );
}
