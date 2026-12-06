from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import require_roles
from app.database import get_db
from app.models import Category, MenuItem, Role
from app.schemas import CategoryOut, MenuItemOut, MenuItemCreate, MenuItemUpdate

router = APIRouter(prefix="/menu", tags=["menu"])


@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Category).order_by(Category.sort_order))
    return result.scalars().all()


@router.get("/items", response_model=list[MenuItemOut])
async def list_items(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(MenuItem).where(MenuItem.active == True))  # noqa: E712
    return result.scalars().all()


@router.get("/items/all", response_model=list[MenuItemOut])
async def list_all_items(
    db: AsyncSession = Depends(get_db),
    _admin=Depends(require_roles(Role.ADMIN, Role.MANAGER)),
):
    """
    Admin view — includes removed (inactive) items so they can be restored.
    This is the ONLY difference from /menu/items: everything else (order-taking
    screen, storefront) calls the plain list, which always filters to active
    items — so removing something here makes it disappear everywhere else
    automatically, with no other screen needing to know about it.
    """
    result = await db.execute(select(MenuItem))
    return result.scalars().all()


@router.post("/items", response_model=MenuItemOut)
async def create_item(
    payload: MenuItemCreate,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(require_roles(Role.ADMIN, Role.MANAGER)),
):
    if not await db.get(Category, payload.category_id):
        raise HTTPException(status_code=400, detail="Category not found")
    item = MenuItem(**payload.model_dump())
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


@router.patch("/items/{item_id}", response_model=MenuItemOut)
async def update_item(
    item_id: str,
    payload: MenuItemUpdate,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(require_roles(Role.ADMIN, Role.MANAGER)),
):
    """Price changes and inventory (stock) adjustments both go through here."""
    from fastapi import HTTPException
    item = (await db.execute(select(MenuItem).where(MenuItem.id == item_id))).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    for field, value in payload.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(item, field, value)
    await db.commit()
    await db.refresh(item)
    return item


@router.post("/items/{item_id}/remove", response_model=MenuItemOut)
async def remove_item(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(require_roles(Role.ADMIN, Role.MANAGER)),
):
    """
    Soft-delete: sets active=False rather than deleting the row, since past
    orders still reference this item by id. It vanishes from the order-taking
    screen and the public storefront immediately (both filter to active only).
    """
    from fastapi import HTTPException
    item = (await db.execute(select(MenuItem).where(MenuItem.id == item_id))).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    item.active = False
    await db.commit()
    await db.refresh(item)
    return item


@router.post("/items/{item_id}/restore", response_model=MenuItemOut)
async def restore_item(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    _admin=Depends(require_roles(Role.ADMIN, Role.MANAGER)),
):
    from fastapi import HTTPException
    item = (await db.execute(select(MenuItem).where(MenuItem.id == item_id))).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    item.active = True
    await db.commit()
    await db.refresh(item)
    return item
