import { useState } from "react";
import { api, setToken } from "./api";

const ChatIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);
const Tick = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token } = await api(`/api/${mode}`, {
        method: "POST",
        body: { username: username.trim(), password },
      });
      setToken(token);
      onAuth();
    } catch (err) {
      setError(
        err.message === "Request failed" || err.message === "Failed to fetch"
          ? "Could not reach the server. Please try again."
          : err.message
      );
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setError("");
    setMode(isLogin ? "signup" : "login");
  }

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <div className="brand">
          <span className="brand-logo"><ChatIcon /></span>
          ChatSpace
        </div>
        <h2>Real-time conversations, without the noise.</h2>
        <p>Jump into a room, see who is online, and chat instantly with your team.</p>
        <ul className="features">
          <li><span className="tick"><Tick /></span>Instant delivery over WebSockets</li>
          <li><span className="tick"><Tick /></span>Live presence and typing indicators</li>
          <li><span className="tick"><Tick /></span>Multiple rooms with saved history</li>
          <li><span className="tick"><Tick /></span>Secure sign-in with JWT authentication</li>
        </ul>
      </section>

      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <h1>{isLogin ? "Welcome back" : "Create your account"}</h1>
          <p className="sub">
            {isLogin ? "Sign in to continue to ChatSpace." : "It takes less than a minute."}
          </p>

          <div className="field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="3 to 20 characters"
              minLength={3}
              maxLength={20}
              autoComplete="username"
              autoFocus
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="input-wrap">
              <input
                id="password"
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                minLength={6}
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
              />
              <button type="button" className="toggle-pw" onClick={() => setShowPw(!showPw)}>
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {error && <div className="error-box" role="alert">{error}</div>}

          <button className="btn" disabled={busy}>
            {busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
          </button>

          <p className="switch">
            {isLogin ? "New here? " : "Already have an account? "}
            <button type="button" className="link" onClick={switchMode}>
              {isLogin ? "Create an account" : "Sign in"}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}