// TodoItem.jsx
import React, { useRef, useEffect } from "react";

export default function TodoItem({
  item,
  index,
  isEditing,
  editedText,
  editedDueDate,
  onEdit,
  onChange,
  onDateChange,
  onSave,
  onDelete,
  onMoveDropdownToggle,
  onMoveItem,
  openMoveDropdown,
  dragHandle,
  lists,
  currentListId,
  toggleDueDate,
  changeDueDate
}) {
  const canSave = isEditing ? Boolean(editedText?.trim()) : true;

  const moveDropdownRef = useRef(null);
  const moveButtonRef = useRef(null);
  const isDropdownOpen = openMoveDropdown === item.id;

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        isDropdownOpen &&
        moveDropdownRef.current &&
        !moveDropdownRef.current.contains(event.target) &&
        moveButtonRef.current &&
        !moveButtonRef.current.contains(event.target)
      ) {
        onMoveDropdownToggle(null); // close via parent
      }
    }
    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isDropdownOpen, onMoveDropdownToggle]);

  const handleMoveItem = (targetListId) => onMoveItem(index, targetListId);
  const toggleDropdown = () =>
    onMoveDropdownToggle(isDropdownOpen ? null : item.id);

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

              {lists && lists.length > 1 && (
                <div className="move-dropdown">
                  <button
                    ref={moveButtonRef}
                    type="button"
                    className="edit btn"
                    onClick={toggleDropdown}
                    title="Move to different list">
                    <span>Move</span>
                  </button>
                  {isDropdownOpen && (
                    <div ref={moveDropdownRef} className="move-options">
                      {lists
                        .filter((list) => list.id !== currentListId)
                        .map((list) => (
                          <button
                            key={list.id}
                            type="button"
                            className="move-option"
                            onClick={() => handleMoveItem(list.id)}>
                            {list.name}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Row 2: due-date checkbox (right) */}
        <div className="due-date-section">
          {isEditing ? (
            <label className="inline-label">
              <input
                type="checkbox"
                checked={!!editedDueDate}
                onChange={(e) => {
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
