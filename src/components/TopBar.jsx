// TopBar.jsx
// Purpose: Global controls (new list, manage lists, trash, sorting/views, theme, user session).
// Why this matters: Keeps primary actions discoverable and consistent across the app.
// UX notes:
// - Menus toggle the parent-managed 'openPanel' to centralize outside-click handling.
// - Disable "New List" submit when input is empty to prevent accidental empty lists.

import { useState } from "react";

export default function TopBar({
  manageOpen,
  onToggleManage,
  onNewList,
  userEmail,
  onSignOut,
  theme,
  onThemeChange,
  THEMES,
  // menu state controlled by parent to unify outside-click behavior
  openPanel, // 'sort' | 'theme' | 'trash' | null
  setOpenPanel,
  // sort/filter
  viewFilter,
  setViewFilter,
  onSortByDueDate,
  onRefreshItems,
  // outside-click anchors
  sortWrapRef,
  themeWrapRef,
  manageBtnRef,
  // Trash anchor
  trashBtnRef
}) {
  const [newListName, setNewListName] = useState("");

  function submitNewList(e) {
    e.preventDefault();
    const name = newListName.trim();
    if (!name) return; // defensive: ignore whitespace submit
    onNewList?.(name);
    setNewListName("");
  }

  return (
    <div className="topbar">
      {/* Branding doubles as a visual anchor */}
      <div className="brand" aria-label="App brand">
      </div>

      <div className="user-controls">
        {/* Create new list inline to reduce navigation overhead */}
        <form onSubmit={submitNewList} className="new-list-form">
          <input
            type="text"
            placeholder="New list name"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            aria-label="New list name"
          />
          <button
            className="btn edit"
            type="submit"
            disabled={!newListName.trim()}
            title="Create a new list">
            <span>+ New List</span>
          </button>
        </form>

        {/* Manage lists: opens side panel controlled by parent */}
        <button
          ref={manageBtnRef}
          type="button"
          className={`btn edit has-caret ${manageOpen ? "open" : ""}`}
          onClick={onToggleManage}
          aria-expanded={manageOpen}
          aria-controls="manage-lists-panel"
          title="Manage lists">
          <span>Manage Lists</span>
        </button>

        {/* Trash toggler: uses openPanel so outside-click logic can close it */}
        <button
          type="button"
          ref={trashBtnRef}
          className={`btn edit ${openPanel === "trash" ? "open" : ""}`}
          onClick={() => setOpenPanel(openPanel === "trash" ? null : "trash")}
          aria-expanded={openPanel === "trash"}
          aria-controls="trash-panel"
          title="Open trash">
          <span>Trash</span>
        </button>

        {/* Sorting & Views: central place to switch list rendering modes */}
        <div ref={sortWrapRef} className="menu-anchor">
          <button
            type="button"
            className={`btn edit has-caret ${
              openPanel === "sort" ? "open" : ""
            }`}
            onClick={() => setOpenPanel(openPanel === "sort" ? null : "sort")}
            aria-haspopup="menu"
            aria-expanded={openPanel === "sort"}
            aria-controls="sort-menu"
            title="Sorting and views">
            <span>Sort</span>
          </button>

          {openPanel === "sort" && (
            <div id="sort-menu" className="title-menu right" role="menu">
              {/* Restore manual order when switching back to "All" */}
              <button
                type="button"
                role="menuitem"
                className={`title-menu-item ${
                  viewFilter === "all" ? "is-active" : ""
                }`}
                onClick={() => {
                  setViewFilter("all");
                  setOpenPanel(null);
                  onRefreshItems?.(); // ensure server/manual order sync
                }}>
                All
              </button>

              {/* Persist "due date" ordering at the server, so it survives reloads */}
              <button
                type="button"
                role="menuitem"
                className="title-menu-item"
                onClick={() => {
                  setViewFilter("all");
                  setOpenPanel(null);
                  onSortByDueDate?.(); // server-side persist of sort
                }}>
                Sort by date
              </button>

              <button
                type="button"
                role="menuitem"
                className={`title-menu-item ${
                  viewFilter === "today" ? "is-active" : ""
                }`}
                onClick={() => {
                  setViewFilter("today");
                  setOpenPanel(null);
                }}>
                Today
              </button>

              <button
                type="button"
                role="menuitem"
                className={`title-menu-item ${
                  viewFilter === "week" ? "is-active" : ""
                }`}
                onClick={() => {
                  setViewFilter("week");
                  setOpenPanel(null);
                }}>
                Week
              </button>

              <button
                type="button"
                role="menuitem"
                className={`title-menu-item ${
                  viewFilter === "noDate" ? "is-active" : ""
                }`}
                onClick={() => {
                  setViewFilter("noDate");
                  setOpenPanel(null);
                }}>
                No Due Date
              </button>
            </div>
          )}
        </div>

        {/* Theme picker: menu */}
        <div ref={themeWrapRef} className="menu-anchor">
          <button
            type="button"
            className={`btn edit has-caret ${
              openPanel === "theme" ? "open" : ""
            }`}
            onClick={() => setOpenPanel(openPanel === "theme" ? null : "theme")}
            aria-haspopup="menu"
            aria-expanded={openPanel === "theme"}
            aria-controls="theme-menu"
            title="Theme selector">
            <span>
              {(THEMES.find((t) => t.value === theme) || THEMES[0]).label}
            </span>
          </button>

          {openPanel === "theme" && (
            <div id="theme-menu" className="title-menu right" role="menu">
              {THEMES.map((t) => {
                const selected = t.value === theme;
                return (
                  <button
                    key={t.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    className={`title-menu-item ${selected ? "is-active" : ""}`}
                    onClick={() => {
                      onThemeChange?.(t.value);
                      setOpenPanel(null); // close menu after selection
                    }}>
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Minimal account controls kept visible for quick access */}
        {userEmail && (
          <span className="user-email" title={userEmail}>
            {userEmail}
          </span>
        )}
        {onSignOut && (
          <button
            className="btn edit"
            type="button"
            onClick={onSignOut}
            title="Sign out">
            <span>Sign out</span>
          </button>
        )}
      </div>
    </div>
  );
}
