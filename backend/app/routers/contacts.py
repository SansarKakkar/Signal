from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Contact, User
from app.schemas import (
    ContactCreateRequest,
    ContactPublic,
    UserPublic,
    UserSearchResult,
)
from app.security import get_current_user
from app.utils import find_user_by_identifier

router = APIRouter(prefix="/api", tags=["contacts"])


@router.get("/contacts", response_model=list[ContactPublic])
async def list_contacts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ContactPublic]:
    """Return all saved contacts for the signed-in user, sorted alphabetically."""
    rows = (
        await db.scalars(
            select(Contact)
            .options(selectinload(Contact.contact_user))
            .where(Contact.owner_id == current_user.id)
        )
    ).all()

    rows.sort(
        key=lambda c: (c.nickname or c.contact_user.display_name).lower()
    )
    return [
        ContactPublic(
            id=row.id,
            nickname=row.nickname,
            created_at=row.created_at,
            user=UserPublic.model_validate(row.contact_user),
        )
        for row in rows
    ]


@router.post("/contacts", response_model=ContactPublic, status_code=status.HTTP_201_CREATED)
async def add_contact(
    payload: ContactCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ContactPublic:
    """Add an existing Signal user as a contact by phone number or @username."""
    target_user, _, _ = await find_user_by_identifier(db, payload.identifier)
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No Signal user found with that phone number or username.",
        )

    if target_user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot add yourself as a contact.",
        )

    existing = await db.scalar(
        select(Contact).where(
            Contact.owner_id == current_user.id,
            Contact.contact_user_id == target_user.id,
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{target_user.display_name} is already in your contacts.",
        )

    contact = Contact(
        owner_id=current_user.id,
        contact_user_id=target_user.id,
        nickname=payload.nickname.strip() if payload.nickname and payload.nickname.strip() else None,
    )
    db.add(contact)
    await db.commit()
    await db.refresh(contact)

    return ContactPublic(
        id=contact.id,
        nickname=contact.nickname,
        created_at=contact.created_at,
        user=UserPublic.model_validate(target_user),
    )


@router.delete("/contacts/{contact_id}")
async def delete_contact(
    contact_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Remove a contact from the signed-in user's contact list."""
    contact = await db.scalar(
        select(Contact).where(
            Contact.id == contact_id,
            Contact.owner_id == current_user.id,
        )
    )
    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Contact not found.",
        )

    await db.delete(contact)
    await db.commit()
    return {"status": "deleted"}


@router.get("/users/search", response_model=list[UserSearchResult])
async def search_users(
    q: str = Query(default="", max_length=64),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UserSearchResult]:
    """Search registered Signal users by name, phone number, or @username."""
    query = select(User).where(User.id != current_user.id)
    cleaned = q.strip().lstrip("@")
    if cleaned:
        pattern = f"%{cleaned}%"
        query = query.where(
            or_(
                User.display_name.ilike(pattern),
                User.phone_number.ilike(pattern),
                User.username.ilike(pattern),
            )
        )

    users = (await db.scalars(query.order_by(User.display_name.asc()).limit(30))).all()
    contact_ids = set(
        (
            await db.scalars(
                select(Contact.contact_user_id).where(Contact.owner_id == current_user.id)
            )
        ).all()
    )

    return [
        UserSearchResult(
            user=UserPublic.model_validate(user),
            is_contact=user.id in contact_ids,
        )
        for user in users
    ]
