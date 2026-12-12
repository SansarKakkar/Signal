import hashlib
import random
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models import Conversation, ConversationMember, User
from app.schemas import (
    AuthTokenResponse,
    DemoLoginRequest,
    OtpRequest,
    OtpRequestResponse,
    OtpVerifyRequest,
    ProfileUpdateRequest,
    UserPublic,
)
from app.security import create_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])

AVATAR_COLORS = ["#3A76F0", "#7C5CFC", "#0E9F6E", "#E02424", "#D97706", "#0891B2"]


def _normalize_identifier(raw: str) -> tuple[str | None, str | None]:
    """
    Determine whether the identifier is a phone number or @username.

    Returns (phone_number, username).
    """
    cleaned = raw.strip()
    if cleaned.startswith("@"):
        return None, cleaned[1:].strip().lower()

    # If it contains letters (other than leading +), treat it as a username.
    if any(ch.isalpha() for ch in cleaned):
        return None, cleaned.lower()

    # Normalize spacing around phone numbers while keeping + if provided.
    compact = " ".join(cleaned.split())
    return compact, None


def _phone_digits(value: str) -> str:
    """Strip non-digit characters for lenient phone number lookup."""
    return "".join(ch for ch in value if ch.isdigit())


async def _find_user_by_identifier(
    db: AsyncSession, identifier: str
) -> tuple[User | None, str | None, str | None]:
    """Look up an existing user by phone number (exact or digit-match) or username."""
    phone, username = _normalize_identifier(identifier)

    if username:
        user = await db.scalar(select(User).where(User.username == username))
        return user, None, username

    if phone:
        # First check exact match, then fallback to digits-only comparison across users.
        user = await db.scalar(select(User).where(User.phone_number == phone))
        if user:
            return user, phone, None

        target_digits = _phone_digits(phone)
        if target_digits:
            all_users = (await db.scalars(select(User))).all()
            for candidate in all_users:
                if _phone_digits(candidate.phone_number) == target_digits:
                    return candidate, candidate.phone_number, None

    return None, phone, username


def _synthetic_phone_from_username(username: str) -> str:
    """Generate a unique deterministic phone placeholder when registering via username."""
    digest = hashlib.sha256(username.encode("utf-8")).hexdigest()
    digits = str(int(digest[:10], 16)).zfill(10)[:10]
    return f"+1 555 {digits[:3]} {digits[3:7]}"


async def _ensure_note_to_self(db: AsyncSession, user: User) -> None:
    """Create a default 'Note to Self' conversation for newly registered users."""
    existing = await db.scalar(
        select(Conversation)
        .join(ConversationMember)
        .where(
            Conversation.type == "note_to_self",
            ConversationMember.user_id == user.id,
        )
    )
    if existing:
        return

    note = Conversation(type="note_to_self", name="Note to Self", created_by=user.id)
    db.add(note)
    await db.flush()
    db.add(ConversationMember(conversation_id=note.id, user_id=user.id, role="admin"))


@router.post("/request-otp", response_model=OtpRequestResponse)
async def request_otp(
    payload: OtpRequest,
    db: AsyncSession = Depends(get_db),
) -> OtpRequestResponse:
    """Mock OTP dispatch: checks if account exists and returns the fixed demo OTP hint."""
    user, _, _ = await _find_user_by_identifier(db, payload.identifier)
    return OtpRequestResponse(
        identifier=payload.identifier.strip(),
        is_new_user=user is None,
        mock_otp_hint=settings.mock_otp,
    )


@router.post("/verify-otp", response_model=AuthTokenResponse)
async def verify_otp(
    payload: OtpVerifyRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Verify the mocked OTP and log in or register the user with a JWT."""
    if payload.otp.strip() != settings.mock_otp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid verification code. Use demo OTP {settings.mock_otp}.",
        )

    now = datetime.now(timezone.utc)
    user, phone, username = await _find_user_by_identifier(db, payload.identifier)
    is_new_user = False

    if user is None:
        is_new_user = True
        resolved_phone = phone or _synthetic_phone_from_username(username or "user")
        default_name = (
            payload.display_name.strip()
            if payload.display_name and payload.display_name.strip()
            else (username.capitalize() if username else resolved_phone)
        )
        user = User(
            phone_number=resolved_phone,
            username=username,
            display_name=default_name,
            about="Hey there! I am using Signal.",
            avatar_color=random.choice(AVATAR_COLORS),
            is_online=True,
            last_seen_at=now,
        )
        db.add(user)
        await db.flush()
        await _ensure_note_to_self(db, user)
    else:
        user.is_online = True
        user.last_seen_at = now

    await db.commit()
    await db.refresh(user)

    token = create_access_token(user.id)
    return AuthTokenResponse(
        access_token=token,
        user=UserPublic.model_validate(user),
        is_new_user=is_new_user,
    )


@router.get("/demo-users", response_model=list[UserPublic])
async def list_demo_users(db: AsyncSession = Depends(get_db)) -> list[UserPublic]:
    """Return seeded users for quick 1-click sign-in during demos and testing."""
    users = (await db.scalars(select(User).order_by(User.created_at.asc()))).all()
    return [UserPublic.model_validate(u) for u in users]


@router.post("/demo-login", response_model=AuthTokenResponse)
async def demo_login(
    payload: DemoLoginRequest,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Issue a JWT directly for a selected seeded user account."""
    user = await db.scalar(select(User).where(User.id == payload.user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo user not found.",
        )

    user.is_online = True
    user.last_seen_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(user)

    return AuthTokenResponse(
        access_token=create_access_token(user.id),
        user=UserPublic.model_validate(user),
        is_new_user=False,
    )


@router.get("/me", response_model=UserPublic)
async def get_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    """Return the currently authenticated user's profile."""
    return UserPublic.model_validate(current_user)


@router.put("/profile", response_model=UserPublic)
async def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserPublic:
    """Update the authenticated user's display name, about bio, username, or avatar."""
    if payload.display_name is not None:
        current_user.display_name = payload.display_name.strip()

    if payload.about is not None:
        current_user.about = payload.about.strip()

    if payload.username is not None:
        cleaned_username = payload.username.strip().lstrip("@").lower() or None
        if cleaned_username:
            conflict = await db.scalar(
                select(User).where(
                    or_(User.username == cleaned_username),
                    User.id != current_user.id,
                )
            )
            if conflict:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="That username is already taken.",
                )
        current_user.username = cleaned_username

    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url or None

    if payload.avatar_color is not None:
        current_user.avatar_color = payload.avatar_color

    await db.commit()
    await db.refresh(current_user)
    return UserPublic.model_validate(current_user)


@router.post("/logout")
async def logout(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Mark the current user offline on logout."""
    current_user.is_online = False
    current_user.last_seen_at = datetime.now(timezone.utc)
    await db.commit()
    return {"status": "logged_out"}
