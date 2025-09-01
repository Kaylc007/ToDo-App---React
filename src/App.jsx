// App.jsx
// Purpose: Root component of the Todo app.
// Manages theme, authentication, lists, todos, and undo functionality.
// Exports: <App/> which wraps <AppInner/> inside <UndoProvider>.

// React + Supabase client
import React from "react";
import { supabase } from "./supabaseClient";

// Custom hooks
import useTheme from "./hooks/useTheme"; // Handles theme state + persistence
import useSupabaseAuth from "./hooks/useSupabaseAuth"; // Manages login state with Supabase
import useLists from "./hooks/useLists"; // CRUD + selection for todo lists
import useTodos from "./hooks/useTodos"; // CRUD + editing for todo items

// Undo provider/context
import { UndoProvider, useUndo } from "./undo/useUndo";
import UndoToast from "./components/UndoToast"; // Snackbar/toast for undo actions

// Pages
import LoginPage from "./components/login";
import TodoPage from "./components/TodoPage";

/* --------------------------------------------
   AppInner: Main application content
   - Initializes hooks
   - Connects hook functions to page props
   - Handles undo logic for deletes
--------------------------------------------- */
function AppInner() {
  /* ---------- Theme hook ---------- */
  const { theme, setTheme } = useTheme();

  /* ---------- Authentication hook ---------- */
  const { session, authReady, signOut } = useSupabaseAuth();

  /* ---------- Lists hook ---------- */
  const {
    lists, // Array of list objects
    currentListId, // Currently active list
    setCurrentListId, // Change active list
    listsLoading, // Loading state for lists
    createNewList, // Create new list
    renameList, // Rename list
    deleteList: softDeleteList, // Soft-delete list (move to trash)
    restoreList: restoreListHook, // Restore list from trash
    refreshLists // Reload lists from DB
  } = useLists(session);

  /* ---------- Todos hook ---------- */
  const {
    items, // Current todo items
    itemsLoading, // Loading state for items
    inputText, // Controlled input for new item
    handleChange, // Update inputText
    addItem, // Add new todo
    editState, // State for currently editing item
    editItem, // Begin editing
    onEditText, // Change edited item text
    onEditDateChange, // Change edited item due date
    saveItem, // Save edited item
    deleteItem: softDeleteItem, // Soft-delete item (move to trash)
    restoreItem: restoreItemHook, // Restore item from trash
    toggleDueDate, // Add/remove due date
    changeDueDate, // Update due date
    setItems, // Directly reorder items
    sortByDueDate, // Sort items by due date
    refreshItems, // Reload items from DB
    moveItem // Move item to different list
  } = useTodos(session, currentListId);

  /* ---------- Undo hook ---------- */
  const { pushUndo, undoLast, canUndo } = useUndo();

  /* ---------- Fallback restore functions ----------
     Used only if hook versions aren't available
  -------------------------------------------------- */
  const restoreItem =
    restoreItemHook ??
    (async (todoId) => {
      await supabase
        .from("todos")
        .update({ deleted_at: null })
        .eq("id", todoId);
    });

  const restoreList =
    restoreListHook ??
    (async (listId) => {
      await supabase
        .from("lists")
        .update({ deleted_at: null })
        .eq("id", listId);
      await supabase
        .from("todos")
        .update({ deleted_at: null })
        .eq("list_id", listId);
    });

  /* ---------- Delete item w/ undo support ---------- */
  async function handleDeleteItem(index) {
    const it = items[index];
    if (!it) return;

    // Push undo action BEFORE deletion
    pushUndo({
      label: `“${it.text}”`,
      restore: async () => {
        await restoreItem(it.id);
        await refreshItems();
      }
    });

    await softDeleteItem(index);
  }

  /* ---------- Delete list w/ undo support ---------- */
  async function handleDeleteList(id) {
    const listName = lists.find((l) => l.id === id)?.name ?? "List";

    pushUndo({
      label: `List “${listName}”`,
      restore: async () => {
        await restoreList(id);
        await refreshLists();
        setCurrentListId(id);
      }
    });

    await softDeleteList(id);
    if (id === currentListId) setItems([]); // Clear items if active list deleted
  }

  /* ---------- Move item to different list ---------- */
  async function handleMoveItem(index, targetListId) {
    const it = items[index];
    if (!it) return;

    // Get the target list name for toast messages
    const targetList = lists.find((list) => list.id === targetListId);
    const targetListName = targetList?.name || "another list";

    // Push undo action BEFORE moving
    pushUndo({
      label: `"${it.text}" moved to "${targetListName}"`,
      restore: async () => {
        // Move back to original list
        await supabase
          .from("todos")
          .update({
            list_id: currentListId,
            position: it.position
          })
          .eq("id", it.id);
        await refreshItems();
      }
    });

    await moveItem(index, targetListId);
  }

  /* ---------- Sign out + reset hooks ---------- */
  function safeSignOut() {
    signOut();
  }

  /* ---------- Auth gating ---------- */
  if (!authReady) return null; // Wait until auth state is known
  if (!session) return <LoginPage />; // Show login if not signed in

  /* ---------- Main page ---------- */
  return (
    <>
      <TodoPage
        /* Session + Lists */
        session={session}
        lists={lists}
        currentListId={currentListId}
        onListChange={setCurrentListId}
        onNewList={createNewList}
        onRenameList={renameList}
        onDeleteList={handleDeleteList}
        listsLoading={listsLoading}
        /* Items */
        items={items}
        itemsLoading={itemsLoading}
        /* Add/Edit */
        inputText={inputText}
        onChange={handleChange}
        onAdd={addItem}
        editState={editState}
        onEdit={editItem}
        onEditText={onEditText}
        onEditDateChange={onEditDateChange}
        onSave={saveItem}
        onDelete={handleDeleteItem}
        toggleDueDate={toggleDueDate}
        changeDueDate={changeDueDate}
        onMove={handleMoveItem}
        /* Sorting + Refresh */
        onReorderItems={setItems}
        onSortByDueDate={sortByDueDate}
        onRefreshItems={refreshItems}
        /* Undo */
        onUndo={undoLast}
        canUndo={canUndo}
        /* Auth / Theme */
        userEmail={session?.user?.email}
        onSignOut={safeSignOut}
        theme={theme}
        onThemeChange={setTheme}
        onRefreshLists={refreshLists}
      />

      {/* Toast appears when undo action is available */}
      <UndoToast />
    </>
  );
}

/* --------------------------------------------
   App: wraps <AppInner/> with <UndoProvider>
   so all child components can use undo context
--------------------------------------------- */
export default function App() {
  return (
    <UndoProvider>
      <AppInner />
    </UndoProvider>
  );
}
