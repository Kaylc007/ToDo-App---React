// useUndo.js
// Purpose: Provide a tiny, app-wide Undo stack with a transient toast.
// Why: Centralizes "undo" behavior so any feature can push an action
// with a label + restore() function, and the UI shows a consistent toast.

import React, {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect
} from "react";

const UndoCtx = createContext(null);

/**
 * UndoProvider
 * @param {number} ttlMs - How long the toast stays visible after the last push.
 * Contract: pushUndo({ label, restore: async () => void })
 */
export function UndoProvider({ children, ttlMs = 15000 }) {
  const [stack, setStack] = useState([]); // LIFO stack of { label, restore }
  const [visible, setVisible] = useState(false);
  const timerRef = useRef(null);

  // Push a new undoable action and (re)start the toast countdown.
  function pushUndo(action) {
    setStack((s) => [...s, action]);
    setVisible(true);

    // Reset countdown on every push so the latest action stays visible.
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setVisible(false), ttlMs);
  }

  // Undo the last action; hide toast and pop stack even if restore throws.
  async function undoLast() {
    clearTimeout(timerRef.current);
    const last = stack.at(-1);
    if (!last) return;

    try {
      await last.restore();
    } finally {
      setStack((s) => s.slice(0, -1));
      setVisible(false);
    }
  }

  // Avoid dangling timers on unmount (memory leak prevention).
  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  const value = useMemo(
    () => ({
      pushUndo,
      undoLast,
      canUndo: stack.length > 0,
      lastLabel: stack.at(-1)?.label ?? "",
      visible,
      hide: () => setVisible(false)
    }),
    [stack, visible]
  );

  return <UndoCtx.Provider value={value}>{children}</UndoCtx.Provider>;
}

export function useUndo() {
  const ctx = useContext(UndoCtx);
  if (!ctx) throw new Error("useUndo must be used inside <UndoProvider>");
  return ctx;
}
