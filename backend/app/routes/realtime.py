from __future__ import annotations

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..realtime import manager

router = APIRouter(prefix="/realtime", tags=["realtime"])


@router.websocket("/pulse")
async def websocket_pulse(websocket: WebSocket) -> None:
	await manager.connect(websocket)
	try:
		while True:
			# Keep the connection alive; we don't expect incoming messages
			await websocket.receive_text()
	except WebSocketDisconnect:
		manager.disconnect(websocket)
	except Exception:
		manager.disconnect(websocket)
