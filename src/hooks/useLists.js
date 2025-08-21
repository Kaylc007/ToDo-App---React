// useLists.js
// Purpose: Own list state (fetch, create, rename, soft-delete, restore) for the signed-in user.
// Why: Keeps list lifecycle logic in one place; UI components just call these functions.

import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

export default function useLists(session) {
  const [lists, setLists] = useState([]);
  const [currentListId, setCurrentListId] = useState(null);
  const [listsLoading, setListsLoading] = useState(true);

  // Fetch all *active* (non-deleted) lists for this user, oldest first.
  async function fetchLists() {
    if (!session?.user?.id) {
      setLists([]);
      setCurrentListId(null);
      return;
    }

    const { data, error } = await supabase
      .from("lists")
      .select("*")
      .eq("user_id", session.user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[useLists] fetchLists error:", error);
      return;
    }

    setLists(data);
    // If we don't have an active list yet, pick the first
    setCurrentListId((prev) => prev ?? data[0]?.id ?? null);
  }

  async function refreshLists() {
    await fetchLists();
  }

  // Restore a soft-deleted list and all its todos
  async function restoreList(listId) {
    const { error: e1 } = await supabase
      .from("lists")
      .update({ deleted_at: null })
      .eq("id", listId);
    if (e1) console.error("[useLists] restoreList list error:", e1);

    const { error: e2 } = await supabase
      .from("todos")
      .update({ deleted_at: null })
      .eq("list_id", listId);
    if (e2) console.error("[useLists] restoreList todos error:", e2);

    await refreshLists();
  }

  // Initial load & when session changes
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setListsLoading(true);
      await fetchLists();
      if (!cancelled) setListsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Create a new list and select it
  async function createNewList(name) {
    const trimmed = name?.trim();
    if (!trimmed || !session?.user?.id) return;

    const { data, error } = await supabase
      .from("lists")
      .insert({ user_id: session.user.id, name: trimmed })
      .select()
      .single();

    if (error) {
      console.error("[useLists] createNewList error:", error);
      return;
    }

    setLists((prev) => [...prev, data]);
    setCurrentListId(data.id);
  }

  // Rename list in DB and mirror locally
  async function renameList(listId, newName) {
    const trimmed = newName?.trim();
    if (!trimmed) return;

    const { error } = await supabase
      .from("lists")
      .update({ name: trimmed })
      .eq("id", listId);

    if (error) {
      console.error("[useLists] renameList error:", error);
      return;
    }

    setLists((prev) =>
      prev.map((l) => (l.id === listId ? { ...l, name: trimmed } : l))
    );
  }

  // Soft delete (mark deleted_at). We confirm here since it's a bulk action.
  async function deleteList(listId) {
    if (!session?.user?.id) return;
    const ok = window.confirm("Delete this list and all its tasks?");
    if (!ok) return;

    const nowIso = new Date().toISOString();

    const { error: listErr } = await supabase
      .from("lists")
      .update({ deleted_at: nowIso })
      .eq("id", listId)
      .eq("user_id", session.user.id);

    if (listErr) {
      console.error("[useLists] deleteList list error:", listErr);
      alert("Could not delete the list.");
      return;
    }

    // Cascade soft-delete to todos (app-level; or use a DB trigger)
    const { error: todosErr } = await supabase
      .from("todos")
      .update({ deleted_at: nowIso })
      .eq("list_id", listId)
      .eq("user_id", session.user.id)
      .is("deleted_at", null);

    if (todosErr) console.error("[useLists] deleteList todos error:", todosErr);

    // Update local state + choose a new current list if needed
    setLists((prev) => {
      const remaining = prev.filter((l) => l.id !== listId);
      setCurrentListId((curr) =>
        curr === listId ? remaining[0]?.id ?? null : curr
      );
      return remaining;
    });
  }

  return {
    lists,
    currentListId,
    setCurrentListId,
    listsLoading,
    createNewList,
    renameList,
    deleteList, // soft delete
    restoreList, // for Undo
    refreshLists // for Undo / external refresh
  };
}
