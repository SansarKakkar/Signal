from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User


def normalize_identifier(raw: str) -> tuple[str | None, str | None]:
    """
    Determine whether an identifier string is a phone number or @username.

    Returns (phone_number, username).
    """
    cleaned = raw.strip()
    if cleaned.startswith("@"):
        return None, cleaned[1:].strip().lower()

    if any(ch.isalpha() for ch in cleaned):
        return None, cleaned.lower()

    compact = " ".join(cleaned.split())
    return compact, None


def phone_digits(value: str) -> str:
    """Strip non-digit characters for lenient phone number comparison."""
    return "".join(ch for ch in value if ch.isdigit())


async def find_user_by_identifier(
    db: AsyncSession, identifier: str
) -> tuple[User | None, str | None, str | None]:
    """Look up an existing user by phone number (exact or digit-match) or username."""
    phone, username = normalize_identifier(identifier)

    if username:
        user = await db.scalar(select(User).where(User.username == username))
        return user, None, username

    if phone:
        user = await db.scalar(select(User).where(User.phone_number == phone))
        if user:
            return user, phone, None

        target_digits = phone_digits(phone)
        if target_digits:
            all_users = (await db.scalars(select(User))).all()
            for candidate in all_users:
                if phone_digits(candidate.phone_number) == target_digits:
                    return candidate, candidate.phone_number, None

    return None, phone, username
