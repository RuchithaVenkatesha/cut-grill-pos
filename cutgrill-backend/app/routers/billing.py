from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import TrialConfig

router = APIRouter(prefix="/billing", tags=["billing"])


class TrialStatusOut(BaseModel):
    trial_start: datetime
    trial_end: datetime
    days_remaining: int
    expired: bool
    subscribed: bool
    banner_message: str | None


@router.get("/trial-status", response_model=TrialStatusOut)
async def trial_status(db: AsyncSession = Depends(get_db)):
    trial = (await db.execute(select(TrialConfig))).scalars().first()
    trial_end = trial.trial_start + timedelta(days=trial.trial_length_days)
    now = datetime.utcnow()
    remaining_seconds = (trial_end - now).total_seconds()
    days_remaining = max(0, int(remaining_seconds // 86400) + (1 if remaining_seconds % 86400 > 0 else 0))
    expired = now >= trial_end

    banner = None
    if trial.subscribed:
        banner = None
    elif expired:
        banner = "Your free trial has ended. Subscribe to keep using CutGrill."
    elif days_remaining <= 2:
        banner = f"Your free trial ends in {days_remaining} day{'s' if days_remaining != 1 else ''} — subscribe to keep access."
    else:
        banner = f"{days_remaining} days left in your free trial."

    return TrialStatusOut(
        trial_start=trial.trial_start,
        trial_end=trial_end,
        days_remaining=days_remaining,
        expired=expired,
        subscribed=trial.subscribed,
        banner_message=banner,
    )


@router.post("/subscribe", response_model=TrialStatusOut)
async def subscribe(db: AsyncSession = Depends(get_db)):
    """Simulates converting from trial to a paid subscription (no real payment processing here)."""
    trial = (await db.execute(select(TrialConfig))).scalars().first()
    trial.subscribed = True
    await db.commit()
    return await trial_status(db)
