// useTodos.js
// Purpose: Own the todos for the current list (fetch, add, edit, soft-delete, due date, sort).
// Why: Centralizes item lifecycle + optimistic updates; components remain thin.
//
// Notes:
// - Exposes refreshItems() that ticks a counter to refetch (simple & explicit).
// - Removes a stray, unused deleteList() from earlier versions (list logic lives in useLists).

import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

export default function useTodos(session, currentListId) {
  const [items, setItems] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  // Trigger to refetch (used by "All" sorting/refresh buttons)
  const [reloadTick, setReloadTick] = useState(0);
  function refreshItems() {
    setReloadTick((t) => t + 1);
  }

  // Fetch todos for current list
  useEffect(() => {
    if (!session?.user?.id || !currentListId) {
      setItems([]);
      return;
    }
    let cancelled = false;

    (async () => {
      setItemsLoading(true);
      const { data, error } = await supabase
        .from("todos")
        .select("*")
        .eq("user_id", session.user.id)
        .eq("list_id", currentListId)
        .is("deleted_at", null)
        .order("position", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.error("[useTodos] fetch error:", error);
        setItemsLoading(false);
        return;
      }

      const mapped = (data ?? []).map((r) => ({
        id: r.id,
        text: r.text,
        dueDate: r.due_date ?? null,
        completed: r.completed,
        position: r.position
      }));

      setItems(mapped);
      setItemsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [session, currentListId, reloadTick]);

  // Local edit state + input
  const [inputText, setInputText] = useState("");
  const [editState, setEditState] = useState({
    index: null,
    text: "",
    dueDate: ""
  });

  function handleChange(e) {
    setInputText(e.target.value);
  }

  // Add a new item at the end (position = max + 1)
  async function addItem() {
    if (!inputText.trim() || !currentListId || !session?.user?.id) return;

    const nextPos = items.length
      ? Math.max(...items.map((i) => i.position)) + 1
      : 0;

    const { data, error } = await supabase
      .from("todos")
      .insert({
        user_id: session.user.id,
        list_id: currentListId,
        text: inputText.trim(),
        due_date: null,
        completed: false,
        position: nextPos
      })
      .select()
      .single();

    if (error) {
      console.error("[useTodos] addItem error:", error);
      return;
    }

    const newItem = {
      id: data.id,
      text: data.text,
      dueDate: data.due_date ?? null,
      completed: data.completed,
      position: data.position
    };

    setItems((prev) =>
      [...prev, newItem].sort((a, b) => a.position - b.position)
    );
    setInputText("");
  }

  // Begin editing an item by index (index refers to `items`, not filtered view)
  function editItem(index) {
    const it = items[index];
    if (!it) return;
    setEditState({ index, text: it.text, dueDate: it.dueDate || "" });
  }
  function onEditText(e) {
    setEditState((p) => ({ ...p, text: e.target.value }));
  }
  function onEditDateChange(e) {
    setEditState((p) => ({ ...p, dueDate: e.target.value }));
  }

  // Persist edits to server + update local state
  async function saveItem(index) {
    const it = items[index];
    if (!it) return;

    const newText = editState.text.trim();
    const newDue = editState.dueDate || null;
    if (!newText) return; // guard: avoid empty text save

    const { error } = await supabase
      .from("todos")
      .update({ text: newText, due_date: newDue })
      .eq("id", it.id);

    if (error) {
      console.error("[useTodos] saveItem error:", error);
      return;
    }

    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], text: newText, dueDate: newDue };
      return copy;
    });
    setEditState({ index: null, text: "", dueDate: "" });
  }

  // Soft-delete a single item by index
  async function deleteItem(index) {
    const it = items[index];
    if (!it || !session?.user?.id) return;

    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from("todos")
      .update({ deleted_at: nowIso }) // ✅ soft delete
      .eq("id", it.id)
      .eq("user_id", session.user.id);

    if (error) {
      console.error("[useTodos] deleteItem error:", error);
      return;
    }

    // Optimistically remove from local state
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  // Restore a soft-deleted todo (used by Undo + Trash)
  async function restoreItem(todoId) {
    if (!session?.user?.id) return;
    const { error } = await supabase
      .from("todos")
      .update({ deleted_at: null })
      .eq("id", todoId)
      .eq("user_id", session.user.id);

    if (error) console.error("[useTodos] restoreItem error:", error);
  }

  // Toggle a due date on/off (defaults to today when turning on)
  async function toggleDueDate(index) {
    const it = items[index];
    if (!it) return;
    const next = it.dueDate ? null : new Date().toISOString().slice(0, 10);

    const { error } = await supabase
      .from("todos")
      .update({ due_date: next })
      .eq("id", it.id);
    if (error) {
      console.error("[useTodos] toggleDueDate error:", error);
      return;
    }

    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], dueDate: next };
      return copy;
    });
  }

  // Change due date explicitly
  async function changeDueDate(index, newDate) {
    const it = items[index];
    if (!it) return;

    const { error } = await supabase
      .from("todos")
      .update({ due_date: newDate || null })
      .eq("id", it.id);
    if (error) {
      console.error("[useTodos] changeDueDate error:", error);
      return;
    }

    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], dueDate: newDate || null };
      return copy;
    });
  }

  // Persist a "Sort by date" order by rewriting positions on the server
  async function sortByDueDate() {
    if (!items.length) return;

    const sorted = [...items].sort((a, b) => {
      const aHas = !!a.dueDate;
      const bHas = !!b.dueDate;
      if (aHas !== bHas) return aHas - bHas; // no-date first
      if (!aHas && !bHas) return a.position - b.position;
      const ad = new Date(a.dueDate).getTime();
      const bd = new Date(b.dueDate).getTime();
      if (ad !== bd) return ad - bd;
      return a.position - b.position;
    });

    const withPos = sorted.map((it, idx) => ({ ...it, position: idx }));
    setItems(withPos); // optimistic local update

    // Persist new positions in parallel
    const updates = withPos.map((it) =>
      supabase.from("todos").update({ position: it.position }).eq("id", it.id)
    );
    const results = await Promise.all(updates);
    const firstErr = results.find((r) => r.error)?.error;
    if (firstErr) {
      console.error("[useTodos] sortByDueDate error:", firstErr);
      alert("Failed to save sort order.");
    }
  }

  // Move an item to a different list
  async function moveItem(index, targetListId) {
    const it = items[index];
    if (!it || !session?.user?.id || !targetListId) return;

    // Get the next position in the target list
    const { data: targetListItems, error: fetchError } = await supabase
      .from("todos")
      .select("position")
      .eq("user_id", session.user.id)
      .eq("list_id", targetListId)
      .is("deleted_at", null)
      .order("position", { ascending: false })
      .limit(1);

    if (fetchError) {
      console.error("[useTodos] moveItem fetch error:", fetchError);
      return;
    }

    const nextPosition =
      targetListItems.length > 0 ? targetListItems[0].position + 1 : 0;
    // Update the item's list_id and position
    const { error } = await supabase
      .from("todos")
      .update({
        list_id: targetListId,
        position: nextPosition
      })
      .eq("id", it.id)
      .eq("user_id", session.user.id);

    if (error) {
      console.error("[useTodos] moveItem error:", error);
      return;
    }

    // Remove from current list's local state
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  return {
    // data
    items,
    itemsLoading,
    // add/edit/delete
    inputText,
    handleChange,
    addItem,
    editState,
    editItem,
    onEditText,
    onEditDateChange,
    saveItem,
    deleteItem,
    // move functionality
    moveItem,
    // due-date helpers
    toggleDueDate,
    changeDueDate,
    // DnD + sort
    setItems,
    sortByDueDate,
    // refresh for “All”
    refreshItems,
    // restore for Undo
    restoreItem
  };
}
