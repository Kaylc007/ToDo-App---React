// supabaseClient.js
// Purpose: Initialize a single Supabase client for the app.
// Why: Centralized client avoids re-creating connections across modules.
//
// Env vars (Vite):
// - VITE_SUPABASE_URL
// - VITE_SUPABASE_ANON_KEY


import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Gentle dev-time checks; avoids noisy errors in production.
if (!url || !anon) {
  // eslint-disable-next-line no-console
  console.warn(
    "[supabaseClient] Missing VITE_SUPABASE_URL and/or VITE_SUPABASE_ANON_KEY. Check your .env."
  );
}

export const supabase = createClient(url, anon);
