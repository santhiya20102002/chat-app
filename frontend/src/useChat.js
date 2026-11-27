import { useEffect, useRef, useState, useCallback } from "react";
import { api, getToken, WS_URL } from "./api";

// Server timestamps are UTC without a timezone marker
export const toLocalTime = (ts) =>
  new Date(ts.replace(" ", "T") + "Z").toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

export function useChat(roomId) {
  const [messages, setMessages] = useState([]);
  const [online, setOnline] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const lastTypingSent = useRef(0);
  const timers = useRef({});

  useEffect(() => {
    if (!roomId) return;
    let cancelled = false;
    setMessages([]);
    setOnline([]);
    setTypingUsers({});

    api(`/api/rooms/${roomId}/messages?limit=50`)
      .then((history) => {
        if (cancelled) return;
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...history.filter((m) => !seen.has(m.id)), ...prev];
        });
      })
      .catch(() => {});

    const ws = new WebSocket(`${WS_URL}/ws/${roomId}?token=${getToken()}`);
    wsRef.current = ws;
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === "message") {
        setMessages((prev) =>
          prev.some((m) => m.id === data.id) ? prev : [...prev, data]
        );
        setTypingUsers((t) => {
          const { [data.user]: _removed, ...rest } = t;
          return rest;
        });
      } else if (data.type === "presence") {
        setOnline(data.users);
      } else if (data.type === "typing") {
        setTypingUsers((t) => ({ ...t, [data.user]: true }));
        clearTimeout(timers.current[data.user]);
        timers.current[data.user] = setTimeout(() => {
          setTypingUsers((t) => {
            const { [data.user]: _removed, ...rest } = t;
            return rest;
          });
        }, 3000);
      }
    };

    return () => {
      cancelled = true;
      ws.close();
      Object.values(timers.current).forEach(clearTimeout);
      timers.current = {};
    };
  }, [roomId]);

  const sendMessage = useCallback((content) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "message", content }));
    }
  }, []);

  const sendTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingSent.current < 2000) return;
    lastTypingSent.current = now;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "typing" }));
    }
  }, []);

  return { messages, online, typingUsers, connected, sendMessage, sendTyping };
}