// TitleSwitcher.jsx
// Purpose: Display the current list name and provide a dropdown (listbox) to switch lists.
// Why: Centralizes list selection UI; parent owns state so outside-click logic can close menus.
//
// A11y notes:
// - The <h1> acts as a button to open the listbox; it has proper ARIA attributes.
// - The menu uses role="listbox" with options as role="option".

import React from "react";

const FILTER_LABELS = { today: "Today", week: "Week", noDate: "No Due Date" };

export default function TitleSwitcher({
  titleWrapRef,
  currentListName,
  lists = [],
  listsLoading,
  currentListId,
  onListChange,
  openPanel,
  setOpenPanel,
  viewFilter
}) {
  const isOpen = openPanel === "title";

  return (
    <div className="heading" ref={titleWrapRef}>
      <h1
        className={`clickable-title ${isOpen ? "is-open" : ""}`}
        role="button"
        tabIndex={0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls="list-switch-menu"
        onClick={() => setOpenPanel(isOpen ? null : "title")}
        onKeyDown={(e) => {
          // Enter/Space toggles; ArrowDown opens for screen-reader-friendly flow
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpenPanel(isOpen ? null : "title");
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpenPanel("title");
          } else if (e.key === "Escape") {
            setOpenPanel(null);
          }
        }}>
        To-Do list: <span className="list-name">{currentListName}</span>
        {viewFilter !== "all" && (
          <span className="filter-pill">{FILTER_LABELS[viewFilter]}</span>
        )}
        <span className="caret" aria-hidden />
      </h1>

      {isOpen && !listsLoading && (lists?.length ?? 0) > 0 && (
        <div
          id="list-switch-menu"
          className="title-menu"
          role="listbox"
          aria-label="Lists">
          {lists.map((l) => {
            const id = l.id ?? String(l.name ?? "list");
            const selected = l.id === currentListId;
            return (
              <button
                key={id}
                role="option"
                aria-selected={selected}
                className={`title-menu-item ${selected ? "is-active" : ""}`}
                onClick={() => {
                  onListChange(l.id);
                  setOpenPanel(null); // close after choosing
                }}>
                {l.name ?? "(untitled)"}
              </button>
            );
          })}
        </div>
      )}

      {/* Optional: helpful empty states */}
      {isOpen && !listsLoading && (lists?.length ?? 0) === 0 && (
        <div className="title-menu empty" role="listbox" aria-label="Lists">
          <div className="title-menu-item is-disabled">No lists yet</div>
        </div>
      )}
    </div>
  );
}
