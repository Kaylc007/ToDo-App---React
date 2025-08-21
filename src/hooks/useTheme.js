// useTheme.js
// Purpose: Manage theme selection and persist it to localStorage + body classes.
// Why: Keeps theme side-effects out of components; only exposes {theme, setTheme}.

import { useEffect, useState } from "react";

export default function useTheme() {
  const [theme, setTheme] = useState("neutral");

  // Load saved theme on first mount
  useEffect(() => {
    const saved = localStorage.getItem("theme");
    if (saved) setTheme(saved);
  }, []);

  // Apply theme class to body + persist
  useEffect(() => {
    document.body.classList.remove("theme-pink", "theme-forest", "theme-ocean");
    if (theme === "pink") document.body.classList.add("theme-pink");
    if (theme === "forest") document.body.classList.add("theme-forest");
    if (theme === "ocean") document.body.classList.add("theme-ocean");
    localStorage.setItem("theme", theme);
  }, [theme]);

  return { theme, setTheme };
}
