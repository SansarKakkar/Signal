from collections import defaultdict
from fastapi import WebSocket


class ConnectionManager:
    """Tracks active WebSocket connections per user ID (supports multiple open tabs)."""

    def __init__(self) -> None:
        self.active_connections: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: str, websocket: WebSocket) -> None:
        """Accept a WebSocket handshake and register it under the user's connection set."""
        await websocket.accept()
        self.active_connections[user_id].add(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket) -> bool:
        """
        Remove a WebSocket connection for user_id.

        Returns True if the user now has zero remaining active sockets.
        """
        sockets = self.active_connections.get(user_id)
        if not sockets:
            return True
        sockets.discard(websocket)
        if not sockets:
            self.active_connections.pop(user_id, None)
            return True
        return False

    def is_user_connected(self, user_id: str) -> bool:
        """Return True if the user has at least one active WebSocket connection."""
        return bool(self.active_connections.get(user_id))

    async def send_to_user(self, user_id: str, payload: dict) -> None:
        """Send a JSON event to every active WebSocket tab owned by user_id."""
        sockets = list(self.active_connections.get(user_id, ()))
        stale: list[WebSocket] = []
        for ws in sockets:
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(user_id, ws)

    async def broadcast_to_users(self, user_ids: set[str] | list[str], payload: dict) -> None:
        """Send a JSON event to all connected sockets belonging to any user in user_ids."""
        for uid in set(user_ids):
            await self.send_to_user(uid, payload)


manager = ConnectionManager()
