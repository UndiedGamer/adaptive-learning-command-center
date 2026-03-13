from __future__ import annotations

from typing import Any, Dict, List

from fastapi import WebSocket


class WebSocketConnectionManager:
	"""Tracks active websocket connections for instructor dashboards."""

	def __init__(self) -> None:
		self._connections: List[WebSocket] = []

	async def connect(self, websocket: WebSocket) -> None:
		await websocket.accept()
		self._connections.append(websocket)

	def disconnect(self, websocket: WebSocket) -> None:
		if websocket in self._connections:
			self._connections.remove(websocket)

	async def broadcast(self, message: Dict[str, Any]) -> None:
		stale: List[WebSocket] = []
		for connection in list(self._connections):
			try:
				await connection.send_json(message)
			except Exception:
				stale.append(connection)
		for connection in stale:
			self.disconnect(connection)


manager = WebSocketConnectionManager()


async def broadcast_event(payload: Dict[str, Any]) -> None:
	"""Helper used by routes to emit realtime events."""
	if not manager:
		return
	await manager.broadcast(payload)
