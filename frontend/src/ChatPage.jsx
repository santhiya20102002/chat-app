import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import { useChat } from "./useChat";

/* ---------- helpers ---------- */
const parseTs = (ts) => new Date(ts.replace(" ", "T") + "Z");
const timeOf = (ts) =>
  parseTs(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function dayLabel(date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function colorFor(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h}, 55%, 46%)`;
}

const ROOM_INFO = {
  general: "Everyone is welcome here",
  random: "Off-topic chat and fun",
  tech: "Code, tools and ideas",
};

// Build day dividers and group consecutive messages from the same sender
function buildItems(messages) {
  const items = [];
  let lastDay = "";
  let group = null;
  for (const m of messages) {
    const d = parseTs(m.created_at);
    const dayKey = d.toDateString();
    if (dayKey !== lastDay) {
      items.push({ type: "day", key: `day-${dayKey}-${m.id}`, label: dayLabel(d) });
      lastDay = dayKey;
      group = null;
    }
    const gap = group ? d - parseTs(group.last) : 0;
    if (group && group.user === m.user && gap < 5 * 60 * 1000) {
      group.msgs.push(m);
      group.last = m.created_at;
    } else {
      group = { type: "group", key: `g-${m.id}`, user: m.user, first: m.created_at, last: m.created_at, msgs: [m] };
      items.push(group);
    }
  }
  return items;
}

/* ---------- small components ---------- */
function Avatar({ name, size = 36 }) {
  return (
    <div
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.42, background: colorFor(name) }}
    >
      {name.slice(0, 1)}
    </div>
  );
}

const icon = (path, size = 18) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
);
const HashIcon = (p) => icon(<><line x1="4" y1="9" x2="20" y2="9" /><line x1="4" y1="15" x2="20" y2="15" /><line x1="10" y1="3" x2="8" y2="21" /><line x1="16" y1="3" x2="14" y2="21" /></>, p?.size);
const SendIcon = () => icon(<><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>);
const LogoutIcon = () => icon(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>);
const MenuIcon = () => icon(<><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></>, 20);
const UsersIcon = () => icon(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>, 20);
const ChatIcon = () => icon(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />, 20);

/* ---------- page ---------- */
export default function ChatPage({ user, onLogout }) {
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState(null);
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const listRef = useRef(null);
  const stick = useRef(true);
  const { messages, online, typingUsers, connected, sendMessage, sendTyping } =
    useChat(roomId);

  useEffect(() => {
    api("/api/rooms").then((r) => {
      setRooms(r);
      if (r.length) setRoomId(r[0].id);
    });
  }, []);

  // Jump to the bottom when switching rooms
  useEffect(() => {
    stick.current = true;
  }, [roomId]);

  // Auto-scroll only if the reader is already near the bottom
  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight });
  }, [messages]);

  function onScroll() {
    const el = listRef.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }

  function submit(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    stick.current = true;
    sendMessage(content);
    setText("");
  }

  const items = useMemo(() => buildItems(messages), [messages]);
  const current = rooms.find((r) => r.id === roomId);

  const typers = Object.keys(typingUsers).filter((u) => u !== user.username);
  const typingText =
    typers.length === 0
      ? ""
      : typers.length === 1
      ? `${typers[0]} is typing`
      : typers.length === 2
      ? `${typers[0]} and ${typers[1]} are typing`
      : "Several people are typing";

  function pickRoom(id) {
    setRoomId(id);
    setMenuOpen(false);
  }

  return (
    <div className="app">
      <div
        className={"scrim" + (menuOpen || membersOpen ? " show" : "")}
        onClick={() => { setMenuOpen(false); setMembersOpen(false); }}
      />

      {/* Sidebar */}
      <aside className={"sidebar" + (menuOpen ? " open" : "")}>
        <div className="side-top">
          <div className="brand">
            <span className="brand-logo"><ChatIcon /></span>
            ChatSpace
          </div>
        </div>
        <div className="side-label">Rooms</div>
        <nav className="rooms">
          {rooms.map((r) => (
            <button
              key={r.id}
              className={"room" + (r.id === roomId ? " active" : "")}
              onClick={() => pickRoom(r.id)}
            >
              <HashIcon size={16} />
              {r.name}
            </button>
          ))}
        </nav>
        <div className="me-card">
          <div className="avatar-wrap">
            <Avatar name={user.username} size={38} />
          </div>
          <div className="me-info">
            <div className="me-name">{user.username}</div>
            <div className="me-status"><span className="status-dot" /> Online</div>
          </div>
          <button className="icon-btn" onClick={onLogout} title="Log out" aria-label="Log out">
            <LogoutIcon />
          </button>
        </div>
      </aside>

      {/* Chat */}
      <main className="chat">
        <header className="chat-header">
          <button className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open rooms">
            <MenuIcon />
          </button>
          <div className="title">
            <h2><HashIcon size={18} /> {current?.name ?? ""}</h2>
            <p>{ROOM_INFO[current?.name] ?? "Team conversation"}</p>
          </div>
          <span className={"pill" + (connected ? "" : " warn")}>
            <span className="status-dot" />
            {connected ? "Connected" : "Connecting…"}
          </span>
          <button className="icon-btn members-btn" onClick={() => setMembersOpen(true)} aria-label="Show members">
            <UsersIcon />
          </button>
        </header>

        <div className="messages" ref={listRef} onScroll={onScroll}>
          {items.length === 0 && (
            <div className="empty">
              <div className="big"><HashIcon size={26} /></div>
              <h3>Welcome to #{current?.name}</h3>
              <p>No messages yet. Say hello and start the conversation.</p>
            </div>
          )}

          {items.map((it) =>
            it.type === "day" ? (
              <div key={it.key} className="day">{it.label}</div>
            ) : (
              <div key={it.key} className={"group" + (it.user === user.username ? " mine" : "")}>
                {it.user !== user.username && <Avatar name={it.user} size={34} />}
                <div className="stack">
                  <div className="meta">
                    {it.user !== user.username && <b>{it.user}</b>}
                    <span>{timeOf(it.first)}</span>
                  </div>
                  {it.msgs.map((m) => (
                    <div className="bubble" key={m.id} title={parseTs(m.created_at).toLocaleString()}>
                      {m.content}
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </div>

        <div className="typing-row">
          {typingText && (
            <>
              <span className="dots"><i /><i /><i /></span>
              <span>{typingText}</span>
            </>
          )}
        </div>

        <div className="composer-wrap">
          <form className="composer" onSubmit={submit}>
            <input
              value={text}
              maxLength={2000}
              placeholder={`Message #${current?.name ?? ""}`}
              onChange={(e) => {
                setText(e.target.value);
                sendTyping();
              }}
            />
            <button className="send-btn" disabled={!text.trim() || !connected} aria-label="Send message">
              <SendIcon />
            </button>
          </form>
        </div>
      </main>

      {/* Members */}
      <aside className={"members" + (membersOpen ? " open" : "")}>
        <div className="members-head">Online — {online.length}</div>
        <div className="members-list">
          {online.map((u) => (
            <div key={u} className="member">
              <div className="avatar-wrap">
                <Avatar name={u} size={32} />
                <span className="status-dot" />
              </div>
              <span className="name">{u}</span>
              {u === user.username && <span className="you-tag">you</span>}
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}