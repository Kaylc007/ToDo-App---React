// TodoItem.jsx
// Purpose: Render a single todo row (view/edit modes) with text, due date, actions,
//          and an optional drag handle (provided by the sortable wrapper).
// Why: Keeps item UI concerns isolated; parent owns data + handlers via props.

import React from "react";

export default function TodoItem({
  item,
  index,
  isEditing,
  editedText,
  editedDueDate,
  onEdit, // enter edit mode for this index
  onChange, // edit input change (text)
  onDateChange, // edit input change (date) — expects event-like { target: { value } }
  onSave, // persist changes for this index
  onDelete, // soft-delete this index
  toggleDueDate, // VIEW mode: toggle presence of a due date
  changeDueDate, // VIEW mode: update date (index, value)
  dragHandle // { attributes, listeners } from dnd-kit (optional)
}) {
  // Disable "Save" if text is blank to avoid empty items
  const canSave = isEditing ? Boolean(editedText?.trim()) : true;

  return (
    <div className="todo-item">
      <div className="todo-card">
        {/* Row 1: text (left) */}
        <div className="todo-left">
          {isEditing ? (
            <input
              type="text"
              value={editedText}
              onChange={onChange}
              aria-label="Edit task text"
            />
          ) : (
            <span>{item.text}</span>
          )}
        </div>

        {/* Row 1: date + drag handle (right) */}
        <div className="todo-right">
          {/* EDIT mode: show date picker only when due date exists */}
          {isEditing ? (
            editedDueDate ? (
              <input
                type="date"
                className="date-input"
                value={editedDueDate || ""}
                onChange={onDateChange}
                aria-label="Edit due date"
              />
            ) : null
          ) : (
            // VIEW mode: inline date change if a due date exists
            item.dueDate && (
              <input
                type="date"
                className="date-input"
                value={item.dueDate || ""}
                onChange={(e) => changeDueDate(index, e.target.value)}
                aria-label="Change due date"
              />
            )
          )}

          {/* Drag handle (only rendered when wrapper provides it) */}
          {dragHandle && (
            <button
              type="button"
              className="drag-handle btn edit"
              aria-label="Drag to reorder"
              {...dragHandle.attributes}
              {...dragHandle.listeners}>
              <span>⋮⋮</span>
            </button>
          )}
        </div>

        {/* Row 2: actions (left) */}
        <div className="todo-actions">
          {isEditing ? (
            <>
              <button
                type="button"
                className="edit btn"
                onClick={() => onSave(index)}
                disabled={!canSave}
                title={canSave ? "Save changes" : "Enter a task name first"}>
                <span>Save</span>
              </button>
              <button
                type="button"
                className="edit btn"
                onClick={() => onDelete(index)}>
                <span>Delete</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="edit btn"
                onClick={() => onEdit(index)}>
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="edit btn"
                onClick={() => onDelete(index)}>
                <span>Delete</span>
              </button>
            </>
          )}
        </div>

        {/* Row 2: due-date checkbox (right)
           Why: A quick toggle for users who don’t want to open the date picker yet. */}
        <div className="due-date-section">
          {isEditing ? (
            <label className="inline-label">
              <input
                type="checkbox"
                checked={!!editedDueDate}
                onChange={(e) => {
                  // In edit mode, synthesize an event-like object for onDateChange
                  const value = e.target.checked
                    ? new Date().toISOString().slice(0, 10)
                    : "";
                  onDateChange({ target: { value } });
                }}
              />
              <span>Add due date</span>
            </label>
          ) : (
            <label className="inline-label">
              <input
                type="checkbox"
                checked={!!item.dueDate}
                onChange={() => toggleDueDate(index)}
                aria-label="Toggle due date"
              />
              <span>Add due date</span>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
