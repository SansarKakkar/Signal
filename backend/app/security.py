import secrets
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models import User, UserSession

bearer_scheme = HTTPBearer(auto_error=False)


async def create_session_token(db: AsyncSession, user_id: str) -> str:
    """Generate a random opaque session token and persist it in the sessions table."""
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.session_expire_days)
    db.add(UserSession(token=token, user_id=user_id, expires_at=expires_at))
    await db.flush()
    return token


async def get_current_session(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> UserSession:
    """Validate the Bearer token against the SQLite sessions table."""
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    session_row = await db.scalar(
        select(UserSession).where(UserSession.token == credentials.credentials)
    )
    if not session_row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid session token.",
        )

    expires_at = session_row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= datetime.now(timezone.utc):
        await db.delete(session_row)
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        )

    return session_row


async def get_current_user(
    session_row: UserSession = Depends(get_current_session),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Resolve the authenticated User for the current database session."""
    user = await db.scalar(select(User).where(User.id == session_row.user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )
    return user
