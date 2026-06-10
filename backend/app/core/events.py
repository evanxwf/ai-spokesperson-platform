"""
WebSocket event bus for real-time progress updates.
See TECH_SPEC §11.2 WebSocket API.
"""

import asyncio
import json
from typing import Dict, Set
from fastapi import WebSocket

logger = __import__("logging").getLogger(__name__)


class EventBus:
    """
    Manages WebSocket connections and broadcasts progress events.
    Supports per-job and per-batch subscriptions.
    """

    def __init__(self):
        self._connections: Dict[str, Dict[str, Set[WebSocket]]] = {
            "jobs": {},      # job_id -> set of WebSockets
            "batches": {},   # batch_id -> set of WebSockets
        }

    async def connect_job(self, websocket: WebSocket, job_id: str) -> None:
        await websocket.accept()
        self._connections["jobs"].setdefault(job_id, set()).add(websocket)
        logger.info(f"WebSocket connected to job: {job_id}")

    async def connect_batch(self, websocket: WebSocket, batch_id: str) -> None:
        await websocket.accept()
        self._connections["batches"].setdefault(batch_id, set()).add(websocket)
        logger.info(f"WebSocket connected to batch: {batch_id}")

    def disconnect_job(self, websocket: WebSocket, job_id: str) -> None:
        if job_id in self._connections["jobs"]:
            self._connections["jobs"][job_id].discard(websocket)
            if not self._connections["jobs"][job_id]:
                del self._connections["jobs"][job_id]

    def disconnect_batch(self, websocket: WebSocket, batch_id: str) -> None:
        if batch_id in self._connections["batches"]:
            self._connections["batches"][batch_id].discard(websocket)
            if not self._connections["batches"][batch_id]:
                del self._connections["batches"][batch_id]

    async def broadcast_job_progress(self, job_id: str, data: dict) -> None:
        if job_id not in self._connections["jobs"]:
            return
        payload = json.dumps({"type": "progress", "job_id": job_id, **data})
        stale = set()
        for ws in self._connections["jobs"][job_id]:
            try:
                await ws.send_text(payload)
            except Exception:
                stale.add(ws)
        for ws in stale:
            self.disconnect_job(ws, job_id)

    async def broadcast_batch_progress(self, batch_id: str, data: dict) -> None:
        if batch_id not in self._connections["batches"]:
            return
        payload = json.dumps({"type": "batch_progress", "batch_id": batch_id, **data})
        stale = set()
        for ws in self._connections["batches"][batch_id]:
            try:
                await ws.send_text(payload)
            except Exception:
                stale.add(ws)
        for ws in stale:
            self.disconnect_batch(ws, batch_id)


# Singleton event bus
event_bus = EventBus()
