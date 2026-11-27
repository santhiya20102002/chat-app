import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { toLocalTime, useChat } from "./useChat";

export default function ChatPage({ user, onLogout }) {
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState(null);
  const [text, setText] = useState("");
  const bottomRef = useRef(null);
  const { messages, online, typingUsers, connected, sendMessage, sendTyping } =
    useChat(roomId);

  useEffect(() => {
    api("/api/rooms").then((r) => {
      setRooms(r);
      if (r.length) setRoomId(r[0].id);
    });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function submit(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    sendMessage(content);
    setText("");
  }

  const typers = Object.keys(typingUsers).filter((u) => u !== user.username);
  const typingText =
    typers.length === 0
      ? ""
      : typers.length === 1
      ? `${typers[0]} is typing…`
      : `${typers.join(", ")} are typing…`;
  const currentRoom = rooms.find((r) => r.id === roomId);

  return (
    <div className="layout">
      <aside className="sidebar">
        <h3>Rooms</h3>
        {rooms.map((r) => (
          <button
            key={r.id}
            className={"room" + (r.id === roomId ? " active" : "")}
            onClick={() => setRoomId(r.id)}
          >
            # {r.name}
          </button>
        ))}
        <div className="spacer" />
        <p className="me">
          <b>{user.username}</b>
        </p>
        <button className="logout" onClick={onLogout}>
          Log out
        </button>
      </aside>

      <main className="chat">
        <header className="chat-header">
          <span># {currentRoom?.name}</span>
          <span className={connected ? "dot on" : "dot"}>
            {connected ? "connected" : "connecting…"}
          </span>
        </header>
        <div className="messages">
          {messages.map((m) => (
            <div
              key={m.id}
              className={"msg" + (m.user === user.username ? " mine" : "")}
            >
              <div className="meta">
                {m.user} · {toLocalTime(m.created_at)}
              </div>
              <div className="bubble">{m.content}</div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        <div className="typing">{typingText}</div>
        <form className="composer" onSubmit={submit}>
          <input
            value={text}
            placeholder="Type a message"
            onChange={(e) => {
              setText(e.target.value);
              sendTyping();
            }}
          />
          <button>Send</button>
        </form>
      </main>

      <aside className="online">
        <h3>Online ({online.length})</h3>
        {online.map((u) => (
          <div key={u} className="user">
            <span className="dot on" /> {u}
          </div>
        ))}
      </aside>
    </div>
  );
}