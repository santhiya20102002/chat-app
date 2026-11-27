import { useState } from "react";
import { api, setToken } from "./api";

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token } = await api(`/api/${mode}`, {
        method: "POST",
        body: { username, password },
      });
      setToken(token);
      onAuth();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <form onSubmit={submit} className="auth-card">
        <h1>{mode === "login" ? "Sign in" : "Create account"}</h1>
        <input
          placeholder="Username (3-20 chars)"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password (min 6 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{mode === "login" ? "Sign in" : "Sign up"}</button>
        <p className="switch">
          {mode === "login" ? "No account? " : "Have an account? "}
          <a href="#" onClick={(e) => { e.preventDefault(); setError(""); setMode(mode === "login" ? "signup" : "login"); }}>
            {mode === "login" ? "Sign up" : "Sign in"}
          </a>
        </p>
      </form>
    </div>
  );
}