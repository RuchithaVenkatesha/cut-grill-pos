from datetime import datetime, timedelta

from fastapi import Depends, HTTPException, status, WebSocket
from app.database import AsyncSessionLocal
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import User, Role
from app.config import SECRET_KEY

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 8
TRIAL_LENGTH_DAYS = 7

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    to_encode["exp"] = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(
    token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if user is None or not user.active:
        raise credentials_exception
    return user


def require_roles(*allowed: Role):
    """Dependency factory: raises 403 unless current user's role is in allowed.
    Also enforces the trial gate first — a role check is meaningless on a locked account."""

    async def checker(user: User = Depends(require_active_account)) -> User:
        if user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {[r.value for r in allowed]}",
            )
        return user

    return checker


def trial_days_remaining(user: User) -> int:
    trial_end = user.created_at + timedelta(days=TRIAL_LENGTH_DAYS)
    remaining_seconds = (trial_end - datetime.utcnow()).total_seconds()
    return max(0, int(remaining_seconds // 86400) + (1 if remaining_seconds % 86400 > 0 else 0))


def trial_expired(user: User) -> bool:
    return datetime.utcnow() >= user.created_at + timedelta(days=TRIAL_LENGTH_DAYS)


async def require_active_account(user: User = Depends(get_current_user)) -> User:
    """
    Use this (instead of get_current_user) on any endpoint that should actually
    be locked once the 7-day trial runs out. Login, signup, and the trial-status/
    subscribe endpoints deliberately use plain get_current_user so a locked-out
    user can still check their status and subscribe.
    """
    if not user.subscribed and trial_expired(user):
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Your 7-day free trial has ended. Subscribe to keep using CutGrill.",
        )
    return user


async def websocket_user(websocket: WebSocket):
    # Browser WebSockets cannot send an Authorization header. Use an offered
    # subprotocol for the bearer token so it never appears in the URL/logs.
    protocols = [p.strip() for p in websocket.headers.get("sec-websocket-protocol", "").split(",")]
    try:
        if len(protocols) != 2 or protocols[0] != "cutgrill":
            raise HTTPException(status_code=401)
        async with AsyncSessionLocal() as db:
            user = await get_current_user(token=protocols[1], db=db)
            await require_active_account(user=user)
            return user
    except HTTPException:
        await websocket.close(code=1008)
        return None
