import { useEffect, useState } from "react";
import { api, clearToken, getToken } from "./api";
import AuthPage from "./AuthPage";
import ChatPage from "./ChatPage";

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

  if (loading) {
    return (
      <div className="spinner-wrap">
        <div className="spinner" />
      </div>
    );
  }
  if (!user) return <AuthPage onAuth={loadUser} />;
  return <ChatPage user={user} onLogout={logout} />;
}