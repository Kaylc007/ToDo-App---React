// useSupabaseAuth.js
// Purpose: Track Supabase auth session and expose a simple API.
// Why: Decouples auth wiring from components; components can just read {session, authReady}.

import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

export default function useSupabaseAuth() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    // Initialize current session
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setAuthReady(true);
    });

    // Subscribe to future auth changes
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, sess) => {
      if (!mounted) return;
      setSession(sess);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    setSession(null);
  }

  return { session, authReady, signOut };
}
