import { useEffect, useState } from "react";
import { api, clearToken, getToken } from "./api";
import AuthPage from "./AuthPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  async function loadUser() {
    try {
      setUser(await api("/api/me"));
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (getToken()) loadUser();
  }, []);

  function logout() {
    clearToken();
    setUser(null);
  }

  if (loading) return <p style={{ padding: 20 }}>Loading...</p>;
  if (!user) return <AuthPage onAuth={loadUser} />;

  return (
    <div style={{ padding: 20 }}>
      <h2>Logged in as {user.username}</h2>
      <button onClick={logout}>Log out</button>
    </div>
  );
}