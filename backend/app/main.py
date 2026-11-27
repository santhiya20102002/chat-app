import os
import sqlite3
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from .auth import create_token, decode_token, hash_password, verify_password
from .db import get_conn, init_db
from .ws import manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Chat API", lifespan=lifespan)

origins = [
    o.strip().rstrip("/")
    for o in os.getenv("FRONTEND_ORIGIN", "http://localhost:5173").split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

bearer = HTTPBearer()


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=20)
    password: str = Field(min_length=6, max_length=100)


def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer)):
    try:
        payload = decode_token(creds.credentials)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    conn = get_conn()
    row = conn.execute(
        "SELECT id, username, created_at FROM users WHERE id = ?",
        (int(payload["sub"]),),
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=401, detail="User not found")
    return dict(row)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/signup", status_code=201)
def signup(body: Credentials):
    pw_hash, salt = hash_password(body.password)
    conn = get_conn()
    try:
        cur = conn.execute(
            "INSERT INTO users(username, password_hash, salt) VALUES (?, ?, ?)",
            (body.username, pw_hash, salt),
        )
        conn.commit()
        user_id = cur.lastrowid
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Username already taken")
    finally:
        conn.close()
    return {"token": create_token(user_id, body.username)}


@app.post("/api/login")
def login(body: Credentials):
    conn = get_conn()
    row = conn.execute(
        "SELECT id, username, password_hash, salt FROM users WHERE username = ?",
        (body.username,),
    ).fetchone()
    conn.close()
    if not row or not verify_password(body.password, row["password_hash"], row["salt"]):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    return {"token": create_token(row["id"], row["username"])}


@app.get("/api/me")
def me(user: dict = Depends(get_current_user)):
    return user


@app.get("/api/rooms")
def list_rooms(user: dict = Depends(get_current_user)):
    conn = get_conn()
    rows = conn.execute("SELECT id, name FROM rooms ORDER BY id").fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/api/rooms/{room_id}/messages")
def room_messages(
    room_id: int,
    limit: int = Query(50, ge=1, le=100),
    before: int | None = None,
    user: dict = Depends(get_current_user),
):
    conn = get_conn()
    sql = (
        "SELECT m.id, u.username AS user, m.content, m.created_at "
        "FROM messages m JOIN users u ON u.id = m.user_id "
        "WHERE m.room_id = ? "
    )
    params = [room_id]
    if before is not None:
        sql += "AND m.id < ? "
        params.append(before)
    sql += "ORDER BY m.created_at DESC, m.id DESC LIMIT ?"
    params.append(limit)
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in reversed(rows)]
@app.websocket("/ws/{room_id}")
async def ws_endpoint(ws: WebSocket, room_id: int, token: str):
    try:
        payload = decode_token(token)
        user_id = int(payload["sub"])
        username = payload["username"]
    except Exception:
        await ws.close(code=4401)
        return

    await manager.connect(room_id, username, ws)
    try:
        while True:
            data = await ws.receive_json()
            kind = data.get("type")
            if kind == "message":
                content = str(data.get("content", "")).strip()[:2000]
                if not content:
                    continue
                conn = get_conn()
                cur = conn.execute(
                    "INSERT INTO messages(room_id, user_id, content) VALUES (?, ?, ?)",
                    (room_id, user_id, content),
                )
                conn.commit()
                row = conn.execute(
                    "SELECT id, created_at FROM messages WHERE id = ?",
                    (cur.lastrowid,),
                ).fetchone()
                conn.close()
                await manager.broadcast(room_id, {
                    "type": "message",
                    "id": row["id"],
                    "user": username,
                    "content": content,
                    "created_at": row["created_at"],
                })
            elif kind == "typing":
                await manager.broadcast(
                    room_id, {"type": "typing", "user": username}, exclude=username
                )
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(room_id, username, ws)