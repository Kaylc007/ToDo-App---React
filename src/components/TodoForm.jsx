// TodoForm.jsx
// Purpose: Controlled input + "Add" button for creating new todos.
// Why: Keeps add flow small and focused; parent owns state/handlers.

import React from "react";

function TodoForm({ inputText, onChange, onAdd }) {
  const canAdd = Boolean(inputText?.trim());

  return (
    <div className="form">
      <input
        type="text"
        value={inputText}
        onChange={onChange}
        placeholder="Add a task"
        className="form-input"
        aria-label="New task"
      />
      <button
        type="button"
        className="add btn"
        onClick={onAdd}
        disabled={!canAdd}
        title={canAdd ? "Add task" : "Type something first"}>
        <span>Add</span>
      </button>
    </div>
  );
}

export default TodoForm;
