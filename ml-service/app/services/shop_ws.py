"""
AgriTech OS — Shop Real-Time WebSocket Broadcast Manager (/ws/shop)
Hỗ trợ phân kênh phía Server (xác thực JWT):
- store (public room): INVENTORY_UPDATED, PRODUCT_UPDATED
- admin_store (Admin only): NEW_ORDER_CREATED, LOW_STOCK_ALERT
- user (specific buyer email): ORDER_STATUS_UPDATED
"""

import asyncio
import json
import logging
from typing import Any, Dict, Set
from fastapi import WebSocket

log = logging.getLogger("agritech.shop_ws")

LOW_STOCK_THRESHOLD = 5


class ShopConnectionManager:
    def __init__(self) -> None:
        # Mapping: WebSocket -> {"role": "admin" | "user" | "guest", "email": str}
        self.connections: Dict[WebSocket, Dict[str, str]] = {}

    async def connect(self, websocket: WebSocket, role: str = "guest", email: str = "") -> None:
        await websocket.accept()
        self.connections[websocket] = {
            "role": (role or "guest").strip().lower(),
            "email": (email or "").strip().lower(),
        }
        log.info(
            f"[WS /ws/shop] Connected role={self.connections[websocket]['role']} "
            f"(active={len(self.connections)})"
        )

    def disconnect(self, websocket: WebSocket) -> None:
        self.connections.pop(websocket, None)
        log.info(f"[WS /ws/shop] Disconnected (active={len(self.connections)})")

    async def broadcast(
        self,
        event: str,
        data: Dict[str, Any],
        channel: str = "store",
        target_email: str = "",
    ) -> None:
        if not self.connections:
            return
        payload = json.dumps({"event": event, "channel": channel, "data": data}, ensure_ascii=False)
        target_em = (target_email or "").strip().lower()
        dead: Set[WebSocket] = set()

        for ws, meta in list(self.connections.items()):
            if channel == "admin_store" and meta.get("role") != "admin":
                continue
            if channel == "user" and (not target_em or meta.get("email") != target_em):
                continue
            try:
                await ws.send_text(payload)
            except Exception:
                dead.add(ws)

        for ws in dead:
            self.connections.pop(ws, None)


shop_ws_manager = ShopConnectionManager()


def emit_shop_event(
    event: str,
    data: Dict[str, Any],
    channel: str = "store",
    target_email: str = "",
) -> None:
    """Phát sự kiện WebSocket post-commit không chặn luồng chính."""
    if not shop_ws_manager.connections:
        return
    try:
        loop = asyncio.get_running_loop()
        loop.create_task(shop_ws_manager.broadcast(event, data, channel=channel, target_email=target_email))
    except RuntimeError:
        pass
