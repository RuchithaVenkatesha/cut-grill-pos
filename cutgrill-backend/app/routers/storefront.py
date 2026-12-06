from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from collections import Counter
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Order, OrderLine, MenuItem, Category, OrderState, TicketStatus
from app.websocket_manager import manager
from app.schemas import CategoryOut, MenuItemOut, OrderOut
from pydantic import BaseModel, Field

router = APIRouter(prefix="/storefront", tags=["storefront"])


class StorefrontLineIn(BaseModel):
    menu_item_id: str
    quantity: int = Field(default=1, ge=1, le=1000)


class StorefrontOrderRequest(BaseModel):
    customer_name: str = Field(min_length=1, max_length=120)
    lines: list[StorefrontLineIn] = Field(min_length=1, max_length=100)


@router.get("/menu", response_model=list[MenuItemOut])
async def storefront_menu(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(MenuItem).where(MenuItem.active == True))  # noqa: E712
    return result.scalars().all()


@router.get("/categories", response_model=list[CategoryOut])
async def storefront_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Category).order_by(Category.sort_order))
    return result.scalars().all()


@router.post("/order", response_model=OrderOut)
async def place_storefront_order(payload: StorefrontOrderRequest, db: AsyncSession = Depends(get_db)):
    """
    Anonymous customer checkout from the public site — no login required.
    server_id is left null-equivalent (there's no staff member); is_online flags
    it for the kitchen/floor UI to distinguish from in-person orders.
    """
    if not payload.lines:
        raise HTTPException(status_code=400, detail="Order must have at least one item")

    quantities = Counter()
    for line in payload.lines:
        quantities[line.menu_item_id] += line.quantity
    for item_id, quantity in quantities.items():
        item = await db.get(MenuItem, item_id)
        if not item or not item.active:
            raise HTTPException(status_code=404, detail="Menu item not found")
        if item.track_stock and item.stock_qty < quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {item.name}")
    order = Order(server_id=None, is_online=True, state=OrderState.SENT_TO_KITCHEN,
                  table_number=f"Online: {payload.customer_name.strip()}")
    db.add(order)
    await db.flush()

    total = 0.0
    for line_in in payload.lines:
        item = (await db.execute(select(MenuItem).where(MenuItem.id == line_in.menu_item_id))).scalar_one_or_none()
        if not item or not item.active:
            raise HTTPException(status_code=404, detail=f"Menu item {line_in.menu_item_id} not found")
        if item.track_stock and item.stock_qty < line_in.quantity:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {item.name}")
        line = OrderLine(
            order_id=order.id, menu_item_id=item.id, item_name=item.name,
            unit_price=item.price, quantity=line_in.quantity,
            sent_to_kitchen_at=datetime.utcnow(), ticket_status=TicketStatus.NEW,
        )
        db.add(line)
        total += item.price * line_in.quantity

    order.total = total
    await db.commit()

    result = await db.execute(
        select(Order).options(selectinload(Order.lines)).where(Order.id == order.id)
    )
    order = result.scalar_one()
    await manager.broadcast("kitchen", "new_ticket_lines", {"order_id": order.id})
    await manager.broadcast("floor", "order_updated", {"order_id": order.id})
    return order
