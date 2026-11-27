from collections import defaultdict

from fastapi import WebSocket


class Manager:
    def __init__(self):
        # room_id -> {username: set of websockets}
        self.rooms = defaultdict(lambda: defaultdict(set))

    async def connect(self, room_id: int, username: str, ws: WebSocket):
        await ws.accept()
        self.rooms[room_id][username].add(ws)
        await self.broadcast(room_id, self._presence(room_id))

    async def disconnect(self, room_id: int, username: str, ws: WebSocket):
        sockets = self.rooms[room_id].get(username)
        if sockets:
            sockets.discard(ws)
            if not sockets:
                del self.rooms[room_id][username]
        await self.broadcast(room_id, self._presence(room_id))

    def _presence(self, room_id: int):
        return {"type": "presence", "users": sorted(self.rooms[room_id].keys())}

    async def broadcast(self, room_id: int, data: dict, exclude: str | None = None):
        for username, sockets in list(self.rooms[room_id].items()):
            if username == exclude:
                continue
            for ws in list(sockets):
                try:
                    await ws.send_json(data)
                except Exception:
                    sockets.discard(ws)


manager = Manager()