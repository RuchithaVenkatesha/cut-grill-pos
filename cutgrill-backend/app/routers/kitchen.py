from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Order, OrderLine, TicketStatus, OrderState
from app.schemas import OrderLineOut, TicketStatusUpdate
from app.websocket_manager import manager
from app.auth import require_active_account, websocket_user

router = APIRouter(prefix="/kitchen", tags=["kitchen"])


@router.get("/tickets", response_model=list[OrderLineOut])
async def active_tickets(db: AsyncSession = Depends(get_db), user=Depends(require_active_account)):
    result = await db.execute(
        select(OrderLine)
        .join(Order)
        .where(
            OrderLine.sent_to_kitchen_at.isnot(None),
            OrderLine.ticket_status != TicketStatus.SERVED,
            Order.state != OrderState.VOIDED,
        )
        .order_by(OrderLine.sent_to_kitchen_at)
    )
    return result.scalars().all()


@router.patch("/tickets/{line_id}/status", response_model=OrderLineOut)
async def update_ticket_status(
    line_id: str, payload: TicketStatusUpdate, db: AsyncSession = Depends(get_db),
    user=Depends(require_active_account)
):
    result = await db.execute(select(OrderLine).where(OrderLine.id == line_id))
    line = result.scalar_one_or_none()
    if not line:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Ticket line not found")

    line.ticket_status = payload.status
    await db.commit()
    await manager.broadcast("kitchen", "ticket_status_changed", {"line_id": line.id})
    await manager.broadcast(
        "floor", "ticket_status_changed",
        {"line_id": line.id, "order_id": line.order_id, "status": payload.status.value},
    )
    return line


@router.websocket("/ws")
async def kitchen_ws(websocket: WebSocket):
    """
    Kitchen displays connect here to receive live ticket pushes.
    This is the real-time replacement for BroadcastChannel — works across
    separate devices, not just tabs on the same browser.
    """
    if not await websocket_user(websocket):
        return
    await manager.connect("kitchen", websocket)
    try:
        while True:
            await websocket.receive_text()  # kitchen clients are push-only; ignore inbound
    except WebSocketDisconnect:
        manager.disconnect("kitchen", websocket)


@router.websocket("/ws/floor")
async def floor_ws(websocket: WebSocket):
    """Servers/managers connect here for order-settled and ticket-status pushes."""
    if not await websocket_user(websocket):
        return
    await manager.connect("floor", websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect("floor", websocket)
