from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import (
    verify_password, create_access_token,
    get_current_user, trial_days_remaining, trial_expired,
)
from app.database import get_db
from app.models import User
from app.schemas import LoginRequest, LoginResponse, TrialInfoOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", deprecated=True)
async def signup():
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Self-signup has been replaced. Request business setup at /setup-organization; existing staff can log in.",
    )


@router.post("/login", response_model=LoginResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == payload.username))
    user = result.scalar_one_or_none()
    if not user or not user.active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    token = create_access_token({"sub": user.id, "role": user.role.value})
    return LoginResponse(
        access_token=token,
        role=user.role,
        full_name=user.full_name,
        user_id=user.id,
    )


@router.get("/trial-status", response_model=TrialInfoOut)
async def my_trial_status(user: User = Depends(get_current_user)):
    """
    Per-user trial info. Deliberately uses get_current_user (not the trial-gated
    dependency) so a user whose trial already expired can still see why they're
    locked and can still hit /auth/subscribe.
    """
    expired = trial_expired(user)
    days = trial_days_remaining(user)
    if user.subscribed:
        message = "Subscribed — full access."
    elif expired:
        message = "Your 7-day free trial has ended. Subscribe to keep using CutGrill."
    else:
        message = f"{days} day{'s' if days != 1 else ''} left in your free trial."
    return TrialInfoOut(days_remaining=days, expired=expired, subscribed=user.subscribed, message=message)


@router.post("/subscribe", response_model=TrialInfoOut)
async def subscribe(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    user.subscribed = True
    await db.commit()
    return TrialInfoOut(
        days_remaining=trial_days_remaining(user), expired=False, subscribed=True, message="Subscribed — full access."
    )
