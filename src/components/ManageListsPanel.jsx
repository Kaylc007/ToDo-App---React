// ManageListsPanel.jsx
// Purpose: Bulk manage lists (open, rename, delete) in a single place.
// Why: Reduces context switches for users who maintain multiple lists.
// Notes: Panel is controlled by parent (open/close) for consistent outside-click handling.

import React from "react";

export default function ManageListsPanel({
  manageOpen,
  listsLoading,
  lists = [],
  renameDrafts, // local text drafts keyed by list id
  onRenameDraftChange, // update local draft without persisting
  onListChange, // switch active list
  currentListId,
  onDeleteList, // soft-delete
  onRenameList, // persist rename
  managePanelRef
}) {
  if (!manageOpen || listsLoading || lists.length === 0) return null;

  return (
    <div
      ref={managePanelRef}
      id="manage-lists-panel"
      className="manage-lists-panel"
      aria-live="polite">
      <strong>Edit all lists</strong>

      <div className="manage-lists-grid">
        {lists.map((l) => {
          const draft = renameDrafts[l.id] ?? "";
          const isCurrent = currentListId === l.id;
          const canSave = draft.trim().length > 0 && draft !== l.name;

          return (
            <div key={l.id} className="manage-lists-row">
              <input
                type="text"
                value={draft}
                onChange={(e) => onRenameDraftChange(l.id, e.target.value)}
                className="list-select flex-1"
                aria-label={`Rename list ${l.name}`}
                placeholder="List name"
              />

              <div className="manage-actions">
                {/* Open: hidden for current list to avoid confusion */}
                {!isCurrent && (
                  <button
                    type="button"
                    className="btn edit"
                    onClick={() => onListChange(l.id)}
                    title="Open this list">
                    <span>Open</span>
                  </button>
                )}

                <button
                  type="button"
                  className="btn edit"
                  onClick={() => onDeleteList?.(l.id)}
                  title="Delete this list">
                  <span>Delete</span>
                </button>

                <button
                  type="button"
                  className="btn edit"
                  onClick={() => onRenameList(l.id, draft)}
                  disabled={!canSave}
                  title={
                    canSave ? "Save new name" : "Change the name to enable Save"
                  }>
                  <span>Save</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
