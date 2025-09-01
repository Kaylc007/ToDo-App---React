// UndoToast.jsx
// Purpose: Non-blocking toast that appears when an undoable action is available.
// Why: Gives users a short window to revert destructive actions without modals.
//
// Notes:
// - role="status" + aria-live="polite" announces changes to AT without stealing focus.
// - Buttons use type="button" to avoid accidental form submits.

import React from "react";
import { useUndo } from "../undo/useUndo";

export default function UndoToast() {
  const { visible, canUndo, lastLabel, undoLast, hide } = useUndo();
  if (!visible || !canUndo) return null;
  // Determine if this is a move action (contains "moved to")
  const isMoveAction = lastLabel && lastLabel.includes("moved to");

  const message = isMoveAction
    ? lastLabel
    : `${lastLabel || "Action"} deleted.`;

  return (
    <div
      className="undo-toast"
      role="status"
      aria-live="polite"
      aria-atomic="true">
      <span className="undo-msg">{message}</span>

      <button
        type="button"
        className="btn edit"
        onClick={undoLast}
        title="Undo last action">
        <span>Undo</span>
      </button>

      <button
        type="button"
        className="btn edit"
        onClick={hide}
        aria-label="Dismiss undo notification"
        title="Dismiss">
        <span>×</span>
      </button>
    </div>
  );
}
