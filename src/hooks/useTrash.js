// useTrash.js
// Purpose: Load, restore, and purge soft-deleted lists and todos.
// Why: Centralizes trash logic; UI stays simple with clear actions.
// Notes: Uses parallel queries/updates for speed and a single `load()` refresher.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

export default function useTrash(session) {
  const [loading, setLoading] = useState(false);
  const [deletedLists, setDeletedLists] = useState([]);
  const [deletedTodos, setDeletedTodos] = useState([]);
  const [listNameById, setListNameById] = useState({});

  // Load everything we need in parallel; fast refresh after any action.
  const load = useCallback(async () => {
    if (!session?.user?.id) {
      setDeletedLists([]);
      setDeletedTodos([]);
      setListNameById({});
      return;
    }
    setLoading(true);
    const uid = session.user.id;

    const [allListsRes, dlRes, dtRes] = await Promise.all([
      supabase.from("lists").select("id,name").eq("user_id", uid),
      supabase
        .from("lists")
        .select("id,name,deleted_at")
        .eq("user_id", uid)
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
      supabase
        .from("todos")
        .select("id,text,list_id,deleted_at")
        .eq("user_id", uid)
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
    ]);

    if (allListsRes.error)
      console.error("[Trash] allLists:", allListsRes.error);
    if (dlRes.error) console.error("[Trash] delLists:", dlRes.error);
    if (dtRes.error) console.error("[Trash] delTodos:", dtRes.error);

    const map = Object.fromEntries(
      (allListsRes.data ?? []).map((l) => [l.id, l.name])
    );
    setListNameById(map);
    setDeletedLists(dlRes.data ?? []);
    setDeletedTodos(dtRes.data ?? []);
    setLoading(false);
  }, [session]);

  useEffect(() => {
    load();
  }, [load]);

  // ---- Actions ----
  async function restoreList(id) {
    const uid = session?.user?.id;
    await Promise.all([
      supabase
        .from("lists")
        .update({ deleted_at: null })
        .eq("id", id)
        .eq("user_id", uid),
      supabase
        .from("todos")
        .update({ deleted_at: null })
        .eq("list_id", id)
        .eq("user_id", uid)
    ]);
    await load();
  }

  async function purgeList(id) {
    const uid = session?.user?.id;
    // delete children first to avoid FK errors
    await Promise.all([
      supabase.from("todos").delete().eq("list_id", id).eq("user_id", uid),
      supabase.from("lists").delete().eq("id", id).eq("user_id", uid)
    ]);
    await load();
  }

  async function restoreTodo(id) {
    const uid = session?.user?.id;
    await supabase
      .from("todos")
      .update({ deleted_at: null })
      .eq("id", id)
      .eq("user_id", uid);
    await load();
  }

  async function purgeTodo(id) {
    const uid = session?.user?.id;
    await supabase.from("todos").delete().eq("id", id).eq("user_id", uid);
    await load();
  }

  // Bulk: do minimal "count heads" before the update so we can report restored totals
  async function restoreAll() {
    const uid = session?.user?.id;

    const [todoCount, listCount] = await Promise.all([
      supabase
        .from("todos")
        .select("*", { count: "exact", head: true })
        .eq("user_id", uid)
        .not("deleted_at", "is", null),
      supabase
        .from("lists")
        .select("*", { count: "exact", head: true })
        .eq("user_id", uid)
        .not("deleted_at", "is", null)
    ]);

    await Promise.all([
      supabase
        .from("todos")
        .update({ deleted_at: null })
        .eq("user_id", uid)
        .not("deleted_at", "is", null),
      supabase
        .from("lists")
        .update({ deleted_at: null })
        .eq("user_id", uid)
        .not("deleted_at", "is", null)
    ]);

    await load();
    return {
      restoredTodos: todoCount.count ?? 0,
      restoredLists: listCount.count ?? 0
    };
  }

  async function purgeAll() {
    const uid = session?.user?.id;
    await Promise.all([
      supabase
        .from("todos")
        .delete()
        .eq("user_id", uid)
        .not("deleted_at", "is", null),
      supabase
        .from("lists")
        .delete()
        .eq("user_id", uid)
        .not("deleted_at", "is", null)
    ]);
    await load();
  }

  return {
    loading,
    deletedLists,
    deletedTodos,
    listNameById,
    refreshTrash: load,
    restoreList,
    purgeList,
    restoreTodo,
    purgeTodo,
    restoreAll,
    purgeAll
  };
}
