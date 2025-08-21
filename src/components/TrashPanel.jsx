// TrashPanel.jsx
// Purpose: Manage "soft-deleted" lists and items (restore or permanently purge).
// Why this exists: It keeps the main UI clean while providing a safe recovery space.
// Notes:
// - Bulk actions close the panel so users immediately see updated UI.
// - Uses onRefreshLists/Items to ensure parent state stays in sync with server.

import { useState, useMemo, useEffect } from "react";

export default function TrashPanel({
  trashOpen,
  trashPanelRef,
  loading,
  deletedLists = [],
  deletedTodos = [],
  listNameById = {},
  onRestoreList,
  onPurgeList,
  onRestoreTodo,
  onPurgeTodo,
  onRestoreAll,
  onPurgeAll,
  onRefreshLists,
  onRefreshItems,
  setOpenPanel
}) {
  const [busy, setBusy] = useState(false);
  // Disable controls while async ops in-flight or initial load is in progress
  const disabled = busy || loading;

  // ---- IMPORTANT: keep all hooks unconditionally at the top (no early return before hooks)

  const totalLists = deletedLists.length;
  const totalTodos = deletedTodos.length;
  const totalCount = totalLists + totalTodos;

  const nothingToRestore = totalCount === 0;
  const nothingToPurge = totalCount === 0;

  // Small status line helps users understand scope before acting
  const statusText = useMemo(() => {
    if (loading) return "Loading…";
    if (totalCount === 0) return "Trash is empty. ✨";
    return `${totalLists} list${
      totalLists !== 1 ? "s" : ""
    } • ${totalTodos} item${totalTodos !== 1 ? "s" : ""}`;
  }, [loading, totalLists, totalTodos, totalCount]);

  // Early return AFTER hooks to preserve hook order (fixes the warning)
  if (!trashOpen) return null;

  async function handleRestoreAll() {
    if (nothingToRestore) return; // avoid no-op clicks
    try {
      setBusy(true);
      const res = await onRestoreAll?.();
      // Testing purposes
      if (res)
        console.log(
          `Restored ${res.restoredTodos ?? "?"} todos and ${
            res.restoredLists ?? "?"
          } lists`
        );
      // Refresh parent state so restored items/lists appear immediately
      await onRefreshLists?.();
      await onRefreshItems?.();
      // Close the panel to see the updated lists/items
      setOpenPanel?.(null);
    } catch (e) {
      // Testing purposes
      console.error("Restore all failed:", e);
    } finally {
      setBusy(false);
    }
  }

  async function handlePurgeAll() {
    if (nothingToPurge) return;
    // Explicit confirm, purge is irreversible
    if (
      !window.confirm(
        "Permanently delete ALL trashed lists and items? This cannot be undone."
      )
    )
      return;
    try {
      setBusy(true);
      await onPurgeAll?.();
      await onRefreshLists?.();
      await onRefreshItems?.();
      // Close to reinforce that everything is gone and avoid accidental re-clicks
      setOpenPanel?.(null);
    } catch (e) {
      console.error("Purge all failed:", e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      ref={trashPanelRef}
      id="trash-panel"
      className="trash-panel"
      aria-live="polite"
      aria-busy={disabled}>
      <header className="trash-title">
        <h2>Trash</h2>
        <div className="trash-status" aria-live="polite">
          {statusText}
        </div>
      </header>

      {/* Bulk actions live at top for predictable placement */}
      <div className="trash-actions">
        <button
          className="btn edit"
          onClick={handleRestoreAll}
          disabled={disabled || nothingToRestore}
          title="Restore all lists and items currently in trash">
          <span>Restore All</span>
        </button>
        <button
          className="btn edit"
          onClick={handlePurgeAll}
          disabled={disabled || nothingToPurge}
          title="Permanently delete all trashed lists and items">
          <span>Purge All</span>
        </button>
      </div>

      {loading ? (
        <p className="trash-empty">Loading…</p>
      ) : (
        <>
          {/* ---- Deleted Lists ---- */}
          <div className="trash-section-title">Lists</div>
          {deletedLists.length === 0 ? (
            <div className="trash-empty">No deleted lists.</div>
          ) : (
            <div className="trash-list">
              {deletedLists.map((l) => (
                <div key={l.id} className="trash-row">
                  <div className="trash-name">
                    {/* Prefer server-provided mapping when available */}
                    {listNameById[l.id] ?? l.name ?? "(untitled)"}
                  </div>
                  <div className="button-group">
                    <button
                      className="btn edit"
                      disabled={disabled}
                      onClick={async () => {
                        try {
                          setBusy(true);
                          await onRestoreList?.(l.id);
                          // Refresh to ensure restored list appears in sidebar immediately
                          await onRefreshLists?.();
                        } catch (e) {
                          console.error("Restore list failed:", e);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      title="Restore this list (and its items)">
                      <span>Restore</span>
                    </button>
                    <button
                      className="btn edit"
                      disabled={disabled}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            "Permanently delete this list and its tasks?"
                          )
                        )
                          return;
                        try {
                          setBusy(true);
                          await onPurgeList?.(l.id);
                          // Refresh so the row disappears without a full reload
                          await onRefreshLists?.();
                        } catch (e) {
                          console.error("Purge list failed:", e);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      title="Permanently delete this list">
                      <span>Purge</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ---- Deleted Items ---- */}
          <div className="trash-section-title">Items</div>
          {deletedTodos.length === 0 ? (
            <div className="trash-empty">No deleted items.</div>
          ) : (
            <div className="trash-items">
              {deletedTodos.map((t) => (
                <div key={t.id} className="trash-row">
                  <div className="trash-name" title={t.text || "(no text)"}>
                    {t.text || "(no text)"}
                  </div>
                  <div className="button-group">
                    <button
                      className="btn edit"
                      disabled={disabled}
                      onClick={async () => {
                        try {
                          setBusy(true);
                          await onRestoreTodo?.(t.id);
                          // Refresh items for current list
                          await onRefreshItems?.();
                        } catch (e) {
                          console.error("Restore item failed:", e);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      title="Restore this item">
                      <span>Restore</span>
                    </button>
                    <button
                      className="btn edit"
                      disabled={disabled}
                      onClick={async () => {
                        if (!window.confirm("Permanently delete this item?"))
                          return;
                        try {
                          setBusy(true);
                          await onPurgeTodo?.(t.id);
                          // Refresh to remove the row
                          await onRefreshItems?.();
                        } catch (e) {
                          console.error("Purge item failed:", e);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      title="Permanently delete this item">
                      <span>Purge</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {deletedLists.length === 0 && deletedTodos.length === 0 && (
            <p className="trash-empty">Trash is empty. ✨</p>
          )}
        </>
      )}
    </section>
  );
}
