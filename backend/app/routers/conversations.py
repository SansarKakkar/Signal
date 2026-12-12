from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Contact, Conversation, ConversationMember, Message, User
from app.schemas import (
    ConversationSummary,
    DirectConversationRequest,
    MessagePreview,
    UserPublic,
)
from app.security import get_current_user

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


async def _compute_unread_count(
    db: AsyncSession,
    conversation_id: str,
    current_user_id: str,
    last_read_message_id: str | None,
) -> int:
    """Count unread non-system messages sent by other users after last_read_message_id."""
    base_filter = [
        Message.conversation_id == conversation_id,
        Message.type != "system",
        Message.sender_id != current_user_id,
    ]

    if last_read_message_id:
        last_read_ts = await db.scalar(
            select(Message.created_at).where(Message.id == last_read_message_id)
        )
        if last_read_ts is not None:
            base_filter.append(Message.created_at > last_read_ts)

    count = await db.scalar(select(func.count()).select_from(Message).where(*base_filter))
    return int(count or 0)


async def build_conversation_summary(
    db: AsyncSession,
    conversation: Conversation,
    current_user: User,
    contact_nicknames: dict[str, str],
) -> ConversationSummary:
    """Assemble a ConversationSummary with display title, unread count, and last message."""
    members = conversation.members
    my_member = next((m for m in members if m.user_id == current_user.id), None)

    latest_msg = await db.scalar(
        select(Message)
        .options(selectinload(Message.sender))
        .where(Message.conversation_id == conversation.id)
        .order_by(Message.created_at.desc())
        .limit(1)
    )

    unread_count = await _compute_unread_count(
        db,
        conversation.id,
        current_user.id,
        my_member.last_read_message_id if my_member else None,
    )

    last_preview = None
    if latest_msg:
        last_preview = MessagePreview(
            id=latest_msg.id,
            sender_id=latest_msg.sender_id,
            sender_name=latest_msg.sender.display_name if latest_msg.sender else None,
            type=latest_msg.type,
            body=latest_msg.body,
            status=latest_msg.status,
            created_at=latest_msg.created_at,
        )

    other_user_public: UserPublic | None = None
    if conversation.type == "note_to_self":
        title = "Note to Self"
        avatar_url = current_user.avatar_url
        avatar_color = "#3A76F0"
        is_online = True
        last_seen_at = current_user.last_seen_at
    elif conversation.type == "direct":
        other_member = next((m for m in members if m.user_id != current_user.id), None)
        other = other_member.user if other_member else current_user
        other_user_public = UserPublic.model_validate(other)
        title = contact_nicknames.get(other.id) or other.display_name
        avatar_url = other.avatar_url
        avatar_color = other.avatar_color
        is_online = other.is_online
        last_seen_at = other.last_seen_at
    else:
        title = conversation.name or "Untitled Group"
        avatar_url = conversation.avatar_url
        avatar_color = "#B7B3A8"
        is_online = any(m.user.is_online for m in members if m.user_id != current_user.id)
        last_seen_at = None

    return ConversationSummary(
        id=conversation.id,
        type=conversation.type,
        title=title,
        avatar_url=avatar_url,
        avatar_color=avatar_color,
        is_online=is_online,
        last_seen_at=last_seen_at,
        other_user=other_user_public,
        member_count=len(members),
        unread_count=unread_count,
        last_message=last_preview,
        updated_at=conversation.updated_at,
    )


@router.get("", response_model=list[ConversationSummary])
async def list_conversations(
    q: str = Query(default="", max_length=64),
    unread_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ConversationSummary]:
    """Return the user's conversations sorted by most recent activity, with optional filters."""
    conversations = (
        await db.scalars(
            select(Conversation)
            .join(ConversationMember)
            .options(
                selectinload(Conversation.members).selectinload(ConversationMember.user)
            )
            .where(ConversationMember.user_id == current_user.id)
            .order_by(Conversation.updated_at.desc())
        )
    ).all()

    contact_rows = (
        await db.scalars(
            select(Contact).where(Contact.owner_id == current_user.id)
        )
    ).all()
    contact_nicknames = {
        c.contact_user_id: c.nickname for c in contact_rows if c.nickname
    }

    summaries: list[ConversationSummary] = []
    search_term = q.strip().lower()

    for conv in conversations:
        summary = await build_conversation_summary(db, conv, current_user, contact_nicknames)
        if unread_only and summary.unread_count == 0:
            continue
        if search_term:
            haystack = " ".join(
                filter(
                    None,
                    [
                        summary.title,
                        summary.other_user.phone_number if summary.other_user else "",
                        summary.other_user.username if summary.other_user else "",
                        summary.last_message.body if summary.last_message else "",
                    ],
                )
            ).lower()
            if search_term not in haystack:
                continue
        summaries.append(summary)

    return summaries


@router.post("/direct", response_model=ConversationSummary)
async def open_or_create_direct_conversation(
    payload: DirectConversationRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationSummary:
    """Open an existing 1-on-1 (or Note to Self) conversation or create a new one."""
    target_user = await db.scalar(select(User).where(User.id == payload.user_id))
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target user not found.",
        )

    contact_rows = (
        await db.scalars(select(Contact).where(Contact.owner_id == current_user.id))
    ).all()
    contact_nicknames = {
        c.contact_user_id: c.nickname for c in contact_rows if c.nickname
    }

    # Handle Note to Self
    if target_user.id == current_user.id:
        existing_note = await db.scalar(
            select(Conversation)
            .join(ConversationMember)
            .options(
                selectinload(Conversation.members).selectinload(ConversationMember.user)
            )
            .where(
                Conversation.type == "note_to_self",
                ConversationMember.user_id == current_user.id,
            )
        )
        if existing_note:
            return await build_conversation_summary(
                db, existing_note, current_user, contact_nicknames
            )

        note = Conversation(type="note_to_self", name="Note to Self", created_by=current_user.id)
        db.add(note)
        await db.flush()
        db.add(ConversationMember(conversation_id=note.id, user_id=current_user.id, role="admin"))
        await db.commit()
        loaded_note = await db.scalar(
            select(Conversation)
            .options(selectinload(Conversation.members).selectinload(ConversationMember.user))
            .where(Conversation.id == note.id)
        )
        assert loaded_note is not None
        return await build_conversation_summary(
            db, loaded_note, current_user, contact_nicknames
        )

    # Look for an existing 1-on-1 chat containing both users
    candidate_convs = (
        await db.scalars(
            select(Conversation)
            .join(ConversationMember)
            .options(
                selectinload(Conversation.members).selectinload(ConversationMember.user)
            )
            .where(
                Conversation.type == "direct",
                ConversationMember.user_id == current_user.id,
            )
        )
    ).all()

    for conv in candidate_convs:
        member_ids = {m.user_id for m in conv.members}
        if target_user.id in member_ids and len(member_ids) == 2:
            return await build_conversation_summary(
                db, conv, current_user, contact_nicknames
            )

    # Create new 1-on-1 conversation
    now = datetime.now(timezone.utc)
    new_conv = Conversation(
        type="direct",
        created_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    db.add(new_conv)
    await db.flush()

    db.add_all(
        [
            ConversationMember(
                conversation_id=new_conv.id, user_id=current_user.id, role="member"
            ),
            ConversationMember(
                conversation_id=new_conv.id, user_id=target_user.id, role="member"
            ),
            Message(
                conversation_id=new_conv.id,
                sender_id=None,
                type="system",
                body=f"You started this chat with {target_user.phone_number}",
                status="read",
                created_at=now,
            ),
        ]
    )
    await db.commit()

    loaded = await db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.members).selectinload(ConversationMember.user))
        .where(Conversation.id == new_conv.id)
    )
    assert loaded is not None
    return await build_conversation_summary(db, loaded, current_user, contact_nicknames)
