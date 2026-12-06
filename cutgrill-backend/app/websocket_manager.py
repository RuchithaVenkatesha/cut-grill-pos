import json
from fastapi import WebSocket


class ConnectionManager:
    """
    Tracks connected WebSocket clients per 'channel' (e.g. 'kitchen', 'floor').
    This is what replaces BroadcastChannel: instead of syncing browser tabs on
    one device, every connected terminal (any device) gets pushed the same event.
    """

    def __init__(self):
        self.active: dict[str, list[WebSocket]] = {}

    async def connect(self, channel: str, websocket: WebSocket):
        await websocket.accept(subprotocol="cutgrill")
        self.active.setdefault(channel, []).append(websocket)

    def disconnect(self, channel: str, websocket: WebSocket):
        if channel in self.active and websocket in self.active[channel]:
            self.active[channel].remove(websocket)

    async def broadcast(self, channel: str, event: str, payload: dict):
        message = json.dumps({"event": event, "payload": payload})
        dead = []
        for ws in self.active.get(channel, []):
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(channel, ws)


manager = ConnectionManager()
