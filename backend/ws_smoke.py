import asyncio
import json

import httpx
import websockets

API = "http://localhost:8000"


def get_token(name):
    body = {"username": name, "password": "secret123"}
    r = httpx.post(f"{API}/api/login", json=body)
    if r.status_code != 200:
        r = httpx.post(f"{API}/api/signup", json=body)
    return r.json()["token"]


async def main():
    ta, tb = get_token("alice"), get_token("bob")
    async with websockets.connect(f"ws://localhost:8000/ws/1?token={ta}") as a, \
               websockets.connect(f"ws://localhost:8000/ws/1?token={tb}") as b:
        await b.send(json.dumps({"type": "typing"}))
        await b.send(json.dumps({"type": "message", "content": "hello from bob"}))
        for _ in range(4):
            print("ALICE GOT:", await asyncio.wait_for(a.recv(), 2))

asyncio.run(main())