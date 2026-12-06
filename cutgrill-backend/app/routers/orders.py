from datetime import datetime
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth import require_active_account, require_roles, get_current_user
from app.database import get_db
from app.models import (
    Order, OrderLine, MenuItem, User, AuditLog, Role,
    OrderState, VoidRequestState, TicketStatus,
)
from app.schemas import (
    CreateOrderRequest, AddLineRequest, OrderOut, VoidRequest, VoidDecision,
)
from app.websocket_manager import manager

router = APIRouter(prefix="/orders", tags=["orders"])


async def _get_order_or_404(order_id: str, db: AsyncSession) -> Order:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.lines))
        .where(Order.id == order_id)
        .execution_options(populate_existing=True)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.post("", response_model=OrderOut)
async def create_order(
    payload: CreateOrderRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_active_account),
):
    order = Order(server_id=user.id, is_retail=payload.is_retail, table_number=payload.table_number)
    db.add(order)
    await db.commit()
    return await _get_order_or_404(order.id, db)


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(order_id: str, db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    return await _get_order_or_404(order_id, db)


@router.get("", response_model=list[OrderOut])
async def recent_orders(db: AsyncSession = Depends(get_db), user=Depends(get_current_user)):
    result = await db.execute(select(Order).options(selectinload(Order.lines))
                              .order_by(Order.created_at.desc()).limit(100))
    return result.scalars().all()


@router.post("/{order_id}/lines", response_model=OrderOut)
async def add_line(
    order_id: str,
    payload: AddLineRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_active_account),
):
    order = await _get_order_or_404(order_id, db)
    if order.state in (OrderState.SETTLED, OrderState.VOIDED):
        raise HTTPException(status_code=400, detail=f"Cannot add lines to a {order.state.value} order")

    item = (await db.execute(select(MenuItem).where(MenuItem.id == payload.menu_item_id))).scalar_one_or_none()
    if not item or not item.active:
        raise HTTPException(status_code=404, detail="Menu item not found")

    # Stock is checked for availability but NOT decremented here — only at settlement.
    quantity_in_order = sum(l.quantity for l in order.lines if l.menu_item_id == item.id)
    if item.track_stock and item.stock_qty < quantity_in_order + payload.quantity:
        raise HTTPException(status_code=400, detail=f"Insufficient stock for {item.name}")

    line = OrderLine(
        order_id=order.id,
        menu_item_id=item.id,
        item_name=item.name,
        unit_price=item.price,
        quantity=payload.quantity,
        notes=payload.notes,
    )
    db.add(line)
    order.total = order.total + item.price * payload.quantity
    await db.commit()
    return await _get_order_or_404(order_id, db)


@router.post("/{order_id}/send-to-kitchen", response_model=OrderOut)
async def send_to_kitchen(
    order_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_active_account),
):
    order = await _get_order_or_404(order_id, db)
    if order.state in (OrderState.SETTLED, OrderState.VOIDED):
        raise HTTPException(status_code=400, detail="Order is already closed")
    if not order.lines:
        raise HTTPException(status_code=400, detail="Add at least one item first")
    now = datetime.utcnow()
    newly_sent = []
    for line in order.lines:
        if line.sent_to_kitchen_at is None:
            line.sent_to_kitchen_at = now
            line.ticket_status = TicketStatus.NEW
            newly_sent.append(line)

    if newly_sent:
        order.state = OrderState.SENT_TO_KITCHEN
        await db.commit()
        await manager.broadcast(
            "kitchen",
            "new_ticket_lines",
            {
                "order_id": order.id,
                "lines": [
                    {"id": l.id, "item_name": l.item_name, "quantity": l.quantity, "notes": l.notes}
                    for l in newly_sent
                ],
            },
        )
    return await _get_order_or_404(order_id, db)


@router.post("/{order_id}/settle", response_model=OrderOut)
async def settle_order(
    order_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_active_account),
):
    order = await _get_order_or_404(order_id, db)
    if order.state == OrderState.SETTLED:
        raise HTTPException(status_code=400, detail="Order already settled")
    if order.state == OrderState.VOIDED:
        raise HTTPException(status_code=400, detail="Cannot settle a voided order")

    if not order.lines:
        raise HTTPException(status_code=400, detail="Cannot settle an empty order")
    # Claim the order and subtract stock in one transaction. A competing
    # settlement or shortage rolls back the complete operation.
    claimed = await db.execute(update(Order).where(Order.id == order.id,
        Order.state.in_([OrderState.OPEN, OrderState.SENT_TO_KITCHEN]))
        .values(state=OrderState.SETTLED, settled_at=datetime.utcnow())
        .execution_options(synchronize_session=False))
    if claimed.rowcount != 1:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Order was already closed")
    quantities = Counter()
    for line in order.lines:
        quantities[line.menu_item_id] += line.quantity
    for item_id, quantity in quantities.items():
        item = await db.get(MenuItem, item_id)
        if item and item.track_stock:
            item_name = item.name
            changed = await db.execute(update(MenuItem).where(MenuItem.id == item_id,
                MenuItem.stock_qty >= quantity).values(stock_qty=MenuItem.stock_qty-quantity)
                .execution_options(synchronize_session=False))
            if changed.rowcount != 1:
                await db.rollback()
                raise HTTPException(status_code=409, detail=f"Insufficient stock for {item_name}")
    await db.commit()
    await manager.broadcast("floor", "order_settled", {"order_id": order.id})
    return await _get_order_or_404(order_id, db)


@router.post("/{order_id}/void-request", response_model=OrderOut)
async def request_void(
    order_id: str,
    payload: VoidRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_active_account),
):
    """
    Void approval is split by ORDER STATE, not by who's asking:
      - OPEN (nothing sent, nothing paid): void immediately, no approval needed.
      - SENT_TO_KITCHEN (food/work in progress): requires manager approval.
      - SETTLED (money already collected): requires admin approval.
    """
    order = await _get_order_or_404(order_id, db)
    order.void_reason = payload.reason

    if order.state == OrderState.OPEN:
        order.state = OrderState.VOIDED
        order.void_request_state = VoidRequestState.APPROVED
        db.add(AuditLog(order_id=order.id, actor_id=user.id, action="void_auto_approved", detail=payload.reason))
    elif order.state == OrderState.SENT_TO_KITCHEN:
        order.void_request_state = VoidRequestState.PENDING_MANAGER
        db.add(AuditLog(order_id=order.id, actor_id=user.id, action="void_requested", detail=payload.reason))
    elif order.state == OrderState.SETTLED:
        order.void_request_state = VoidRequestState.PENDING_ADMIN
        db.add(AuditLog(order_id=order.id, actor_id=user.id, action="void_requested", detail=payload.reason))
    else:
        raise HTTPException(status_code=400, detail="Order is already voided")

    await db.commit()
    await manager.broadcast("kitchen", "order_updated", {"order_id": order.id})
    await manager.broadcast("floor", "order_updated", {"order_id": order.id})
    return await _get_order_or_404(order_id, db)


@router.post("/{order_id}/void-decide", response_model=OrderOut)
async def decide_void(
    order_id: str,
    payload: VoidDecision,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_active_account),
):
    order = await _get_order_or_404(order_id, db)

    if order.void_request_state == VoidRequestState.PENDING_MANAGER:
        if user.role not in (Role.MANAGER, Role.ADMIN):
            raise HTTPException(status_code=403, detail="Requires manager or admin approval")
    elif order.void_request_state == VoidRequestState.PENDING_ADMIN:
        if user.role != Role.ADMIN:
            raise HTTPException(status_code=403, detail="Requires admin approval")
    else:
        raise HTTPException(status_code=400, detail="No pending void request on this order")

    if payload.approve:
        order.void_request_state = VoidRequestState.APPROVED
        order.state = OrderState.VOIDED
        action = "void_approved"
    else:
        order.void_request_state = VoidRequestState.DENIED
        action = "void_denied"

    db.add(AuditLog(order_id=order.id, actor_id=user.id, action=action, detail=payload.note))
    await db.commit()
    await manager.broadcast("kitchen", "order_updated", {"order_id": order.id})
    await manager.broadcast("floor", "order_updated", {"order_id": order.id})
    return await _get_order_or_404(order_id, db)
