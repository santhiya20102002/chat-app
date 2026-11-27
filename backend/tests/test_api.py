import pytest
from starlette.websockets import WebSocketDisconnect

from app.db import get_conn


def signup(client, name, pw="secret123"):
    return client.post("/api/signup", json={"username": name, "password": pw})


def test_signup_works(client):
    r = signup(client, "tester1")
    assert r.status_code == 201
    assert "token" in r.json()


def test_duplicate_username_fails(client):
    signup(client, "dupuser")
    r = signup(client, "dupuser")
    assert r.status_code == 409


def test_login_wrong_password_returns_401(client):
    signup(client, "loginuser")
    r = client.post("/api/login", json={"username": "loginuser", "password": "wrongpass"})
    assert r.status_code == 401


def test_login_success_and_me(client):
    signup(client, "meuser")
    r = client.post("/api/login", json={"username": "meuser", "password": "secret123"})
    token = r.json()["token"]
    me = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "meuser"


def test_protected_route_without_token(client):
    r = client.get("/api/me")
    assert r.status_code in (401, 403)


def test_same_password_different_hash(client):
    signup(client, "saltA", "samepassword")
    signup(client, "saltB", "samepassword")
    conn = get_conn()
    rows = conn.execute(
        "SELECT password_hash, salt FROM users WHERE username IN ('saltA','saltB')"
    ).fetchall()
    conn.close()
    assert len(rows) == 2
    assert rows[0]["salt"] != rows[1]["salt"]
    assert rows[0]["password_hash"] != rows[1]["password_hash"]


def test_websocket_invalid_token_rejected(client):
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/1?token=not-a-real-token"):
            pass


def test_websocket_message_saved_and_in_history(client):
    token = signup(client, "wsuser").json()["token"]
    with client.websocket_connect(f"/ws/1?token={token}") as ws:
        ws.receive_json()  # presence
        ws.send_json({"type": "message", "content": "hi from test"})
        msg = ws.receive_json()
        assert msg["type"] == "message"
        assert msg["content"] == "hi from test"
    r = client.get("/api/rooms/1/messages", headers={"Authorization": f"Bearer {token}"})
    assert any(m["content"] == "hi from test" for m in r.json())