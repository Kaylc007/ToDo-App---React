// login.jsx
// Purpose: Simple landing card that hosts the <Auth/> component.
// Why: Keeps authentication UI decoupled from app logic; swap providers easily.

import Auth from "../Auth";

export default function LoginPage() {
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-sub">Sign in to manage your tasks</p>
        <Auth />
      </div>
    </div>
  );
}
