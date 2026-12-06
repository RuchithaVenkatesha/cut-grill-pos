from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import (
    verify_password, hash_password, create_access_token,
    get_current_user, trial_days_remaining, trial_expired, TRIAL_LENGTH_DAYS,
)
from app.database import get_db
from app.models import User, Role
from app.notifications import send_signup_alert, send_trial_welcome_email
from app.schemas import LoginRequest, LoginResponse, SignupRequest, TrialInfoOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=LoginResponse)
async def signup(payload: SignupRequest, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    existing = (await db.execute(select(User).where(User.username == payload.username))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username already taken")

    # Self-signup creates the business owner account (admin role) with a fresh
    # 7-day trial clock starting now — this is a real user, not a seeded demo one.
    user = User(
        username=payload.username,
        email=payload.email,
        full_name=payload.full_name,
        role=Role.ADMIN,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    # Fire-and-forget: both run after the response is sent, never delay or break signup.
    background_tasks.add_task(send_signup_alert, user.username, user.full_name, user.email)
    trial_end = user.created_at + timedelta(days=TRIAL_LENGTH_DAYS)
    background_tasks.add_task(send_trial_welcome_email, user.email, user.full_name, trial_end)

    token = create_access_token({"sub": user.id, "role": user.role.value})
    return LoginResponse(access_token=token, role=user.role, full_name=user.full_name, user_id=user.id)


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
