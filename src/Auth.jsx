// Auth.jsx
// Purpose: Simple email "magic link" sign-in via Supabase OTP.
// Why: Keeps auth UI minimal; avoids password handling in the app.
//
// UX notes:
// - Disables submit while sending, trims input, and guards against empty email.
// - Shows a confirmation message after the OTP email is sent.
// - Adds basic aria labeling for better accessibility.

import { useState } from "react";
import { supabase } from "./supabaseClient";

export default function Auth() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function signIn(e) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || loading) return;

    try {
      setLoading(true);
      const { error } = await supabase.auth.signInWithOtp({ email: trimmed });
      if (error) {
        alert(error.message);
      } else {
        setSent(true);
      }
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <p role="status" aria-live="polite">
        Check your email for the login link.
      </p>
    );
  }

  const canSubmit = !!email.trim() && !loading;

  return (
    <form onSubmit={signIn} style={{ display: "flex", gap: 8 }}>
      <label htmlFor="email" className="sr-only">
        Email address
      </label>
      <input
        id="email"
        type="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        aria-label="Email address"
        autoComplete="email"
      />
      <button
        type="submit"
        disabled={!canSubmit}
        title={canSubmit ? "Send login link" : "Enter your email"}>
        {loading ? "Sending…" : "Send Login Link"}
      </button>
    </form>
  );
}
