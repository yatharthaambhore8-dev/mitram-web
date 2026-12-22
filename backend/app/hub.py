"""In-process WebSocket hub. One API process is enough for a household pilot; to run several
processes, replace `publish` with Redis or PostgreSQL LISTEN/NOTIFY."""
import asyncio
from dataclasses import dataclass, field
from uuid import UUID

from fastapi import WebSocket
from fastapi.encoders import jsonable_encoder
from sqlalchemy import select

from .db import system_session
from .models import CareLink


@dataclass(eq=False)
class Client:
    ws: WebSocket
    user_id: UUID | None = None       # caregiver connection
    robot_elder: UUID | None = None   # robot connection
    token_hash: str | None = None
    elders: set[UUID] = field(default_factory=set)


class Hub:
    def __init__(self):
        self.clients: set[Client] = set()
        self.loop: asyncio.AbstractEventLoop | None = None

    @staticmethod
    def load_elders(user_id) -> set[UUID]:
        with system_session() as s:
            return set(s.scalars(select(CareLink.elder_id).where(CareLink.caregiver_id == user_id, CareLink.revoked_at.is_(None))))

    def refresh_user(self, user_id):
        """Call after links change, so revoked caregivers stop receiving events at once."""
        e = self.load_elders(user_id)
        mine = [c for c in list(self.clients) if c.user_id == user_id]
        for c in mine:
            c.elders = e
        if mine and self.loop:  # open pages then drop what this person may no longer see
            asyncio.run_coroutine_threadsafe(self._fan(mine, {"event": "access.changed", "elder_id": None, "data": None}), self.loop)

    def robot_online(self, elder_id) -> bool:
        return any(c.robot_elder == elder_id for c in list(self.clients))

    async def _send(self, c: Client, payload):
        try:
            await c.ws.send_json(payload)
        except Exception:
            self.clients.discard(c)

    async def _fan(self, targets, payload):
        await asyncio.gather(*(self._send(c, payload) for c in targets))

    def publish(self, elder_id, event: str, data=None, to: str = "all", user_id=None):
        """Thread-safe. to: all | robot | caregivers (optionally a single caregiver)."""
        if not self.loop:
            return
        payload = jsonable_encoder({"event": event, "elder_id": elder_id, "data": data})
        targets = [c for c in list(self.clients)
                   if (to in ("all", "robot") and c.robot_elder == elder_id)
                   or (to in ("all", "caregivers") and c.user_id and elder_id in c.elders and (user_id is None or c.user_id == user_id))]
        if targets:
            asyncio.run_coroutine_threadsafe(self._fan(targets, payload), self.loop)

    def drop(self, *, user_id=None, token_hash=None):
        for c in list(self.clients):
            if (user_id and c.user_id == user_id) or (token_hash and c.token_hash == token_hash):
                self.clients.discard(c)
                if self.loop:
                    asyncio.run_coroutine_threadsafe(c.ws.close(code=4401), self.loop)


hub = Hub()
