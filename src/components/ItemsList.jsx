// ItemsList.jsx
// Purpose: Render the list of items, optionally wrapped in dnd-kit context.
// Why: Keeps DnD wiring + visible/base index mapping in one place; the row UI stays in TodoItem.

import React from "react";
import SortableTodoItem from "./SortableTodoItem";
import { DndContext, closestCenter } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";

export default function ItemsList({
  items, // full array (source of truth)
  displayItems, // filtered/derived view subset
  editState, // { index, text, dueDate }
  dndEnabled, // only allow drag when 'all' view
  sensors, // DnD sensors from parent
  handleDragEnd, // merges local reorder + server persist
  baseIndexFromVisible, // maps visible index -> index in `items`
  // handlers
  onEdit,
  onEditText,
  onEditDateChange,
  onSave,
  onDelete,
  toggleDueDate,
  changeDueDate,
  theme
}) {
  // Helper to render the list (reduces duplication between DnD and non-DnD branches)
  const renderList = () => (
    <ul>
      {displayItems.map((item, vIndex) => {
        const baseIndex = baseIndexFromVisible(vIndex);
        return (
          <SortableTodoItem
            key={item.id ?? vIndex} // fallback helps dev, real app should ensure stable id
            item={item}
            index={baseIndex}
            isEditing={editState.index === baseIndex}
            editedText={editState.text}
            editedDueDate={editState.dueDate}
            onEdit={onEdit}
            onChange={onEditText}
            onDateChange={onEditDateChange}
            onSave={onSave}
            onDelete={onDelete}
            toggleDueDate={toggleDueDate}
            // VIEW mode date change expects (index, value); convert from visible -> base
            changeDueDate={(_, val) => changeDueDate(baseIndex, val)}
            isFirst={baseIndex === 0}
            isLast={baseIndex === items.length - 1}
            theme={theme}
          />
        );
      })}
    </ul>
  );

  // Wrap with DnD context only when enabled, so non-DnD views stay lighter/simpler
  if (dndEnabled) {
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}>
        <SortableContext
          items={displayItems.map((i) => String(i.id))}
          strategy={verticalListSortingStrategy}>
          {renderList()}
        </SortableContext>
      </DndContext>
    );
  }

  return renderList();
}
