// SortableTodoItem.jsx
// Purpose: Wrap a <TodoItem/> with dnd-kit sortable behavior.
// Why split: Keeps drag logic separate so <TodoItem/> stays presentational.
// Contract: Receives the same props as TodoItem, plus `item` with a stable `id`.

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import TodoItem from "./TodoItem";

export default function SortableTodoItem(props) {
  const { item } = props;

  // dnd-kit gives us DOM bindings + transform/transition for the dragged element
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: String(item.id) });

  // Visual feedback while dragging; z-index ensures it floats above neighbors
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    boxShadow: isDragging ? "0 8px 24px rgba(0,0,0,.18)" : undefined,
    zIndex: isDragging ? 2 : 1
  };

  // Passed to TodoItem; bind only to the drag handle button (not the entire row)
  const dragHandle = { attributes, listeners };

  return (
    <li ref={setNodeRef} style={style}>
      <TodoItem {...props} dragHandle={dragHandle} />
    </li>
  );
}
