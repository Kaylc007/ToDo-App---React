// TodoPage.jsx
// Purpose: Main page UI that wires together top bar, title/list switcher, items list,
//   trash panel, and the add-todo form.
// Why this component: Centralizes view state (open panels, filters, DnD) and delegates
//   data operations to hooks passed in via props (lists/todos/trash).

import { useEffect, useMemo, useRef, useState } from "react";
import TodoForm from "./TodoForm";
import TopBar from "./TopBar";
import TitleSwitcher from "./TitleSwitcher";
import ManageListsPanel from "./ManageListsPanel";
import ItemsList from "./ItemsList";
import TrashPanel from "./TrashPanel";
import useTrash from "../hooks/useTrash";

import {
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { supabase } from "../supabaseClient";

/* ===== Theme metadata (UI copy) =====
   TIP: consider moving to a shared constants file if reused elsewhere. */
const THEMES = [
  { value: "neutral", label: "Neutral Calm" },
  { value: "pink", label: "Pretty in Pink" },
  { value: "forest", label: "Forest Green" },
  { value: "ocean", label: "Ocean Breeze" }
];

/** YYYY-MM-DD for "today" filters (kept here for readability). */
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

/** Is an ISO date within the next 7 days (inclusive)? */
function inNext7Days(iso) {
  if (!iso) return false;
  const d = new Date(`${iso}T00:00:00`);
  const t0 = new Date();
  t0.setHours(0, 0, 0, 0);
  const t7 = new Date(t0);
  t7.setDate(t7.getDate() + 7);
  return d >= t0 && d <= t7;
}

export default function TodoPage(props) {
  const {
    /* Add form */
    inputText,
    onChange,
    onAdd,
    /* Items */
    items,
    itemsLoading,
    /* Edit flows */
    editState,
    onEdit,
    onEditText,
    onEditDateChange,
    onSave,
    onDelete,
    /* Item utils */
    toggleDueDate,
    changeDueDate,
    onMove,
    /* Reorder handler (parent owns persistence) */
    onReorderItems,
    /* Lists */
    lists,
    currentListId,
    onListChange,
    onNewList,
    onRenameList,
    onDeleteList,
    listsLoading,
    /* Sorting / refresh (server sync) */
    onSortByDueDate,
    onRefreshItems,
    onRefreshLists,
    /* Auth / Top bar */
    userEmail,
    onSignOut,
    /* Theme */
    theme,
    onThemeChange,
    /* Session (passed through only where needed) */
    session
  } = props;

  /* ------------ Panel state ------------
     Centralized here so outside-click + Escape can close any open panel.
     Values: 'title' | 'sort' | 'theme' | 'manage' | 'trash' | null */
  const [openPanel, setOpenPanel] = useState(null);
  const manageOpen = openPanel === "manage";

  /* ------------ Manage lists drafts ------------
     Local copy of names so user can type without immediately persisting. */
  const [renameDrafts, setRenameDrafts] = useState({});
  function onToggleManage() {
    if (openPanel === "manage") {
      setOpenPanel(null);
      return;
    }
    const map = {};
    for (const l of lists) map[l.id] = l.name;
    setRenameDrafts(map);
    setOpenPanel("manage");
  }
  function handleRenameDraftChange(id, value) {
    setRenameDrafts((prev) => ({ ...prev, [id]: value }));
  }

  /* Current list label shown in title area (fallback keeps UI stable). */
  const currentListName = useMemo(() => {
    const found = lists.find((l) => l.id === currentListId);
    return found?.name ?? "To-Do List";
  }, [lists, currentListId]);

  /* ------------ Move dropdown state ------------
     Track which item's move dropdown is open */
  const [openMoveDropdown, setOpenMoveDropdown] = useState(null); // null = closed, itemId = open for that item

  const handleMoveDropdownToggle = (itemId) => {
    setOpenMoveDropdown(openMoveDropdown === itemId ? null : itemId);
  };

  // function to handle moving items
  const handleMoveItem = (index, targetListId) => {
    onMove(index, targetListId);
    setOpenMoveDropdown(null); // Close dropdown after move
  };

  /* ------------ Anchor refs ------------
     These anchor elements help (1) position menus/panels and
     (2) implement outside-click behavior consistently. */
  const titleWrapRef = useRef(null);
  const themeWrapRef = useRef(null);
  const sortWrapRef = useRef(null);
  const manageBtnRef = useRef(null);
  const managePanelRef = useRef(null);
  const trashBtnRef = useRef(null);
  const trashPanelRef = useRef(null);

  /* Close any open panel on outside click or Escape
     Why: Users expect menus/panels to dismiss when interacting elsewhere. */
  useEffect(() => {
    function onDocMouseDown(e) {
      const insideTitle = titleWrapRef.current?.contains(e.target);
      const insideTheme = themeWrapRef.current?.contains(e.target);
      const insideSort = sortWrapRef.current?.contains(e.target);
      const insideManageBtn = manageBtnRef.current?.contains?.(e.target);
      const insideManagePanel = managePanelRef.current?.contains?.(e.target);
      const insideTrashBtn = trashBtnRef.current?.contains?.(e.target);
      const insideTrashPanel = trashPanelRef.current?.contains?.(e.target);
      if (
        insideTitle ||
        insideTheme ||
        insideSort ||
        insideManageBtn ||
        insideManagePanel ||
        insideTrashBtn ||
        insideTrashPanel
      ) {
        return; // clicks inside anchors do not close
      }
      setOpenPanel(null);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpenPanel(null);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  /* ------------ Filters ------------
     View-only filters do not change server state. */
  const [viewFilter, setViewFilter] = useState("all"); // 'all' | 'today' | 'week' | 'noDate'
  const displayItems = useMemo(() => {
    switch (viewFilter) {
      case "today":
        return items.filter((i) => i.dueDate === todayStr());
      case "week":
        return items.filter((i) => inNext7Days(i.dueDate));
      case "noDate":
        return items.filter((i) => !i.dueDate);
      default:
        return items;
    }
  }, [items, viewFilter]);

  /* ------------ Drag & Drop ------------
     Only enabled in 'all' view; other views are derived order and read-only. */
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 130, tolerance: 5 }
    }),
    useSensor(KeyboardSensor)
  );
  const dndEnabled = viewFilter === "all";

  /* Persist manual order on server
     Why: Keeps order consistent across devices and reloads. */
  async function persistPositions(updated) {
    const updates = updated.map((it, idx) =>
      supabase.from("todos").update({ position: idx }).eq("id", it.id)
    );
    const results = await Promise.all(updates);
    const err = results.find((r) => r?.error)?.error;
    if (err) console.error("Failed to persist order:", err);
  }

  /* On drag end: optimistic reorder then persist
     Guard: only write if index actually changed. */
  function handleDragEnd(event) {
    if (!dndEnabled) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((i) => String(i.id) === String(active.id));
    const newIndex = items.findIndex((i) => String(i.id) === String(over.id));
    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;

    const reordered = arrayMove(items, oldIndex, newIndex).map((it, idx) => ({
      ...it,
      position: idx
    }));
    onReorderItems?.(reordered); // optimistic local state update
    persistPositions(reordered); // async server persist
  }

  /* Map visible index -> original index (used by child actions that reference
     the visible list while parent state remains the source of truth). */
  function baseIndexFromVisible(visibleIdx) {
    const id = displayItems[visibleIdx]?.id;
    return items.findIndex((i) => i.id === id);
  }

  /* ------------ Trash data/actions ------------
     Loaded on-demand to avoid overhead when the panel is closed. */
  const {
    loading: trashLoading,
    deletedLists,
    deletedTodos,
    listNameById,
    refreshTrash,
    restoreList: restoreListFromTrash,
    purgeList,
    restoreTodo,
    purgeTodo,
    restoreAll,
    purgeAll
  } = useTrash(session);

  useEffect(() => {
    if (openPanel === "trash") {
      refreshTrash(); // fetch latest when opening trash panel
    }
  }, [openPanel, refreshTrash]);

  return (
    <>
      {/* Top bar hosts global actions: manage lists, trash, filters, theme, account */}
      <div className="app-wrap">
        <TopBar
          manageOpen={manageOpen}
          onToggleManage={onToggleManage}
          onNewList={onNewList}
          userEmail={userEmail}
          onSignOut={onSignOut}
          theme={theme}
          onThemeChange={onThemeChange}
          THEMES={THEMES}
          openPanel={openPanel}
          setOpenPanel={setOpenPanel}
          viewFilter={viewFilter}
          setViewFilter={setViewFilter}
          onSortByDueDate={onSortByDueDate}
          onRefreshItems={onRefreshItems}
          sortWrapRef={sortWrapRef}
          themeWrapRef={themeWrapRef}
          manageBtnRef={manageBtnRef}
          trashBtnRef={trashBtnRef}
        />

        <div className="container">
          {/* Title area: current list selector + quick filters */}
          <TitleSwitcher
            titleWrapRef={titleWrapRef}
            currentListName={currentListName}
            lists={lists}
            openPanel={openPanel}
            setOpenPanel={setOpenPanel}
            viewFilter={viewFilter}
            listsLoading={listsLoading}
            currentListId={currentListId}
            onListChange={(id) => {
              onListChange(id);
              setOpenPanel(null); // close dropdown after selection for snappier UX
            }}
          />

          {/* Manage lists side panel */}
          <ManageListsPanel
            manageOpen={manageOpen}
            listsLoading={listsLoading}
            lists={lists}
            renameDrafts={renameDrafts}
            onRenameDraftChange={handleRenameDraftChange}
            onListChange={onListChange}
            currentListId={currentListId}
            onDeleteList={onDeleteList}
            onRenameList={onRenameList}
            managePanelRef={managePanelRef}
          />

          {/* Trash / Recovery panel (soft-deletes) */}
          <TrashPanel
            trashOpen={openPanel === "trash"}
            trashPanelRef={trashPanelRef}
            loading={trashLoading}
            deletedLists={deletedLists}
            deletedTodos={deletedTodos}
            listNameById={listNameById}
            onRestoreList={async (id) => {
              await restoreListFromTrash(id);
              await onRefreshLists?.();
              onListChange(id); // focus restored list to reduce "where did it go?" confusion
              setOpenPanel(null);
            }}
            onPurgeList={async (id) => {
              await purgeList(id);
              await onRefreshLists?.();
            }}
            onRestoreTodo={async (id) => {
              await restoreTodo(id);
              await onRefreshItems?.();
            }}
            onPurgeTodo={async (id) => {
              await purgeTodo(id);
              await onRefreshItems?.();
            }}
            onRestoreAll={async () => {
              await restoreAll();
              await onRefreshLists?.();
              await onRefreshItems?.();
            }}
            onPurgeAll={async () => {
              await purgeAll();
              await onRefreshLists?.();
              await onRefreshItems?.();
            }}
            onRefreshLists={onRefreshLists}
            onRefreshItems={onRefreshItems}
            setOpenPanel={setOpenPanel}
          />

          {/* Add-new form kept above the items list for visibility */}
          <TodoForm inputText={inputText} onChange={onChange} onAdd={onAdd} />

          {/* Items list area */}
          {itemsLoading ? (
            <p aria-live="polite">Loading items…</p>
          ) : (
            <ItemsList
              items={items}
              displayItems={displayItems}
              editState={editState}
              dndEnabled={dndEnabled}
              sensors={sensors}
              handleDragEnd={handleDragEnd}
              baseIndexFromVisible={baseIndexFromVisible}
              onEdit={onEdit}
              onEditText={onEditText}
              onEditDateChange={onEditDateChange}
              onSave={onSave}
              onDelete={onDelete}
              onMove={onMove}
              onMoveDropdownToggle={handleMoveDropdownToggle}
              onMoveItem={handleMoveItem}
              openMoveDropdown={openMoveDropdown}
              toggleDueDate={toggleDueDate}
              changeDueDate={changeDueDate}
              theme={theme}
              lists={lists}
              currentListId={currentListId}
            />
          )}
        </div>
      </div>
    </>
  );
}
