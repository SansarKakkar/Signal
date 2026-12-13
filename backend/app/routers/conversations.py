from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import (
    Contact,
    Conversation,
    ConversationMember,
    Message,
    MessageDeletion,
    User,
)
from app.schemas import (
    AddGroupMembersRequest,
    ConversationSummary,
    CreateGroupRequest,
    DirectConversationRequest,
    DisappearingTimerRequest,
    GroupDetailsResponse,
    GroupMemberPublic,
    MessagePreview,
    MessagePublic,
    UpdateGroupRequest,
    UpdateMemberRoleRequest,
    UserPublic,
)
from app.security import get_current_user
from app.ws_manager import manager

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


async def _compute_unread_count(
    db: AsyncSession,
    conversation_id: str,
    current_user_id: str,
    last_read_message_id: str | None,
) -> int:
    """Count unread non-system messages not deleted for current_user after last_read_message_id."""
    now = datetime.now(timezone.utc)
    hidden_ids = select(MessageDeletion.message_id).where(
        MessageDeletion.user_id == current_user_id
    )
    base_filter = [
        Message.conversation_id == conversation_id,
        Message.type.notin_(["system", "deleted"]),
        Message.sender_id != current_user_id,
        Message.id.notin_(hidden_ids),
        or_(Message.expires_at.is_(None), Message.expires_at > now),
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

    now = datetime.now(timezone.utc)
    hidden_ids = select(MessageDeletion.message_id).where(
        MessageDeletion.user_id == current_user.id
    )
    latest_msg = await db.scalar(
        select(Message)
        .options(selectinload(Message.sender))
        .where(
            Message.conversation_id == conversation.id,
            Message.id.notin_(hidden_ids),
            or_(Message.expires_at.is_(None), Message.expires_at > now),
        )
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
        disappearing_ttl=conversation.disappearing_ttl,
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


async def _load_group_for_member(
    db: AsyncSession, conversation_id: str, user_id: str
) -> tuple[Conversation, ConversationMember]:
    """Load a group conversation and verify that user_id is a current member."""
    conv = await db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.members).selectinload(ConversationMember.user))
        .execution_options(populate_existing=True)
        .where(Conversation.id == conversation_id)
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )
    if conv.type != "group":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This action is only supported for group conversations.",
        )
    my_member = next((m for m in conv.members if m.user_id == user_id), None)
    if not my_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this group.",
        )
    return conv, my_member


def _require_admin(member: ConversationMember) -> None:
    """Raise 403 Forbidden if the member does not hold the admin role."""
    if member.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only group admins can perform this action.",
        )


async def _broadcast_group_event(
    conv: Conversation,
    recipient_ids: list[str],
    system_msg: Message | None = None,
) -> None:
    """Broadcast a group system message and group.updated notification via WebSockets."""
    if system_msg is not None:
        public_msg = MessagePublic(
            id=system_msg.id,
            conversation_id=system_msg.conversation_id,
            sender_id=None,
            sender_name=None,
            type=system_msg.type,
            body=system_msg.body,
            reply_to_id=None,
            attachment_url=None,
            status=system_msg.status,
            created_at=system_msg.created_at,
        )
        await manager.broadcast_to_users(
            recipient_ids,
            {
                "type": "message.new",
                "conversation_id": conv.id,
                "message": public_msg.model_dump(mode="json"),
            },
        )

    await manager.broadcast_to_users(
        recipient_ids,
        {
            "type": "group.updated",
            "conversation_id": conv.id,
        },
    )


@router.post(
    "/group",
    response_model=ConversationSummary,
    status_code=status.HTTP_201_CREATED,
)
async def create_group(
    payload: CreateGroupRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationSummary:
    """Create a new group with the creator as admin and selected initial members."""
    group_name = payload.name.strip()
    if not group_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Group name cannot be empty.",
        )

    other_ids = list(dict.fromkeys(uid for uid in payload.member_ids if uid != current_user.id))
    valid_others: list[User] = []
    if other_ids:
        valid_others = list(
            (await db.scalars(select(User).where(User.id.in_(other_ids)))).all()
        )

    now = datetime.now(timezone.utc)
    group = Conversation(
        type="group",
        name=group_name,
        created_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    db.add(group)
    await db.flush()

    sys_msg = Message(
        conversation_id=group.id,
        sender_id=None,
        type="system",
        body=f"{current_user.display_name} created the group",
        status="read",
        created_at=now,
    )
    db.add(sys_msg)
    await db.flush()

    memberships = [
        ConversationMember(
            conversation_id=group.id,
            user_id=current_user.id,
            role="admin",
            last_read_message_id=sys_msg.id,
        )
    ]
    for member_user in valid_others:
        memberships.append(
            ConversationMember(
                conversation_id=group.id,
                user_id=member_user.id,
                role="member",
            )
        )
    db.add_all(memberships)
    await db.commit()

    loaded = await db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.members).selectinload(ConversationMember.user))
        .where(Conversation.id == group.id)
    )
    assert loaded is not None

    all_member_ids = [m.user_id for m in loaded.members]
    await _broadcast_group_event(loaded, all_member_ids, system_msg=sys_msg)

    return await build_conversation_summary(db, loaded, current_user, {})


@router.get("/{conversation_id}/details", response_model=GroupDetailsResponse)
async def get_group_details(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GroupDetailsResponse:
    """Return group metadata and its full member list (admins sorted first)."""
    conv, _ = await _load_group_for_member(db, conversation_id, current_user.id)
    summary = await build_conversation_summary(db, conv, current_user, {})

    sorted_members = sorted(
        conv.members,
        key=lambda m: (0 if m.role == "admin" else 1, m.user.display_name.lower()),
    )
    return GroupDetailsResponse(
        conversation=summary,
        members=[
            GroupMemberPublic(
                user=UserPublic.model_validate(m.user),
                role=m.role,
                joined_at=m.joined_at,
            )
            for m in sorted_members
        ],
    )


@router.patch("/{conversation_id}", response_model=ConversationSummary)
async def rename_group(
    conversation_id: str,
    payload: UpdateGroupRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationSummary:
    """Rename a group conversation (admin only)."""
    conv, my_member = await _load_group_for_member(db, conversation_id, current_user.id)
    _require_admin(my_member)

    new_name = payload.name.strip()
    if not new_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Group name cannot be empty.",
        )

    now = datetime.now(timezone.utc)
    conv.name = new_name
    conv.updated_at = now
    sys_msg = Message(
        conversation_id=conv.id,
        sender_id=None,
        type="system",
        body=f"{current_user.display_name} renamed the group to {new_name}",
        status="read",
        created_at=now,
    )
    db.add(sys_msg)
    await db.commit()

    await db.refresh(conv)
    await _broadcast_group_event(
        conv, [m.user_id for m in conv.members], system_msg=sys_msg
    )
    return await build_conversation_summary(db, conv, current_user, {})


@router.post("/{conversation_id}/members", response_model=GroupDetailsResponse)
async def add_group_members(
    conversation_id: str,
    payload: AddGroupMembersRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GroupDetailsResponse:
    """Add one or more users to a group (admin only)."""
    conv, my_member = await _load_group_for_member(db, conversation_id, current_user.id)
    _require_admin(my_member)

    existing_ids = {m.user_id for m in conv.members}
    requested_ids = [uid for uid in dict.fromkeys(payload.user_ids) if uid not in existing_ids]
    if not requested_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected users are already members of this group.",
        )

    users_to_add = (
        await db.scalars(select(User).where(User.id.in_(requested_ids)))
    ).all()
    if not users_to_add:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No matching users found.",
        )

    now = datetime.now(timezone.utc)
    for u in users_to_add:
        db.add(ConversationMember(conversation_id=conv.id, user_id=u.id, role="member"))

    added_names = ", ".join(u.display_name for u in users_to_add)
    conv.updated_at = now
    sys_msg = Message(
        conversation_id=conv.id,
        sender_id=None,
        type="system",
        body=f"{current_user.display_name} added {added_names}",
        status="read",
        created_at=now,
    )
    db.add(sys_msg)
    await db.commit()

    reloaded = await db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.members).selectinload(ConversationMember.user))
        .execution_options(populate_existing=True)
        .where(Conversation.id == conv.id)
    )
    assert reloaded is not None

    await _broadcast_group_event(
        reloaded, [m.user_id for m in reloaded.members], system_msg=sys_msg
    )
    return await get_group_details(conversation_id, current_user, db)


@router.patch(
    "/{conversation_id}/members/{target_user_id}",
    response_model=GroupDetailsResponse,
)
async def update_group_member_role(
    conversation_id: str,
    target_user_id: str,
    payload: UpdateMemberRoleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GroupDetailsResponse:
    """Promote a member to admin or demote an admin to member (admin only)."""
    conv, my_member = await _load_group_for_member(db, conversation_id, current_user.id)
    _require_admin(my_member)

    target_member = next((m for m in conv.members if m.user_id == target_user_id), None)
    if not target_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found in this group.",
        )

    if target_member.role == payload.role:
        return await get_group_details(conversation_id, current_user, db)

    if payload.role == "member":
        admin_count = sum(1 for m in conv.members if m.role == "admin")
        if admin_count <= 1 and target_member.role == "admin":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Promote another admin before stepping down.",
            )

    now = datetime.now(timezone.utc)
    target_member.role = payload.role
    conv.updated_at = now
    action_text = (
        f"{current_user.display_name} made {target_member.user.display_name} an admin"
        if payload.role == "admin"
        else f"{current_user.display_name} removed admin rights from {target_member.user.display_name}"
    )
    sys_msg = Message(
        conversation_id=conv.id,
        sender_id=None,
        type="system",
        body=action_text,
        status="read",
        created_at=now,
    )
    db.add(sys_msg)
    await db.commit()

    await _broadcast_group_event(
        conv, [m.user_id for m in conv.members], system_msg=sys_msg
    )
    return await get_group_details(conversation_id, current_user, db)


@router.delete("/{conversation_id}/members/{target_user_id}")
async def remove_or_leave_group(
    conversation_id: str,
    target_user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Remove a member (admin only) or allow the signed-in user to leave the group."""
    conv, my_member = await _load_group_for_member(db, conversation_id, current_user.id)

    is_self_leave = target_user_id == current_user.id
    if not is_self_leave:
        _require_admin(my_member)

    target_member = next((m for m in conv.members if m.user_id == target_user_id), None)
    if not target_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Member not found in this group.",
        )

    affected_user_ids = [m.user_id for m in conv.members]
    target_name = target_member.user.display_name
    remaining_members = [m for m in conv.members if m.user_id != target_user_id]

    await db.delete(target_member)

    if not remaining_members:
        await db.delete(conv)
        await db.commit()
        await manager.broadcast_to_users(
            affected_user_ids,
            {"type": "group.updated", "conversation_id": conv.id},
        )
        return {"status": "group_deleted"}

    # Ensure at least one admin remains if the last admin leaves.
    if not any(m.role == "admin" for m in remaining_members):
        remaining_members.sort(key=lambda m: m.joined_at)
        remaining_members[0].role = "admin"

    now = datetime.now(timezone.utc)
    conv.updated_at = now
    body = (
        f"{target_name} left the group"
        if is_self_leave
        else f"{current_user.display_name} removed {target_name}"
    )
    sys_msg = Message(
        conversation_id=conv.id,
        sender_id=None,
        type="system",
        body=body,
        status="read",
        created_at=now,
    )
    db.add(sys_msg)
    await db.commit()

    await _broadcast_group_event(conv, affected_user_ids, system_msg=sys_msg)
    return {"status": "removed"}


def _format_ttl(seconds: int | None) -> str:
    """Format disappearing message TTL for system notices."""
    if not seconds:
        return "Off"
    if seconds < 60:
        return f"{seconds}s"
    if seconds < 3600:
        return f"{seconds // 60}m"
    if seconds < 86400:
        return f"{seconds // 3600}h"
    return f"{seconds // 86400}d"


@router.patch("/{conversation_id}/disappearing", response_model=ConversationSummary)
async def set_disappearing_timer(
    conversation_id: str,
    payload: DisappearingTimerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationSummary:
    """Enable, update, or disable disappearing messages for any conversation."""
    conv = await db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.members).selectinload(ConversationMember.user))
        .execution_options(populate_existing=True)
        .where(Conversation.id == conversation_id)
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    if not any(m.user_id == current_user.id for m in conv.members):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this conversation.",
        )

    now = datetime.now(timezone.utc)
    conv.disappearing_ttl = payload.ttl_seconds
    conv.updated_at = now
    notice_body = (
        f"{current_user.display_name} set disappearing messages to {_format_ttl(payload.ttl_seconds)}"
        if payload.ttl_seconds
        else f"{current_user.display_name} turned off disappearing messages"
    )
    sys_msg = Message(
        conversation_id=conv.id,
        sender_id=None,
        type="system",
        body=notice_body,
        status="read",
        created_at=now,
    )
    db.add(sys_msg)
    await db.commit()
    await db.refresh(conv)

    member_ids = [m.user_id for m in conv.members]
    await _broadcast_group_event(conv, member_ids, system_msg=sys_msg)
    await manager.broadcast_to_users(
        member_ids,
        {
            "type": "conversation.disappearing",
            "conversation_id": conv.id,
            "disappearing_ttl": conv.disappearing_ttl,
        },
    )
    return await build_conversation_summary(db, conv, current_user, {})


@router.delete("/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Delete a direct chat, clear Note to Self, or leave a group chat."""
    conv = await db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.members).selectinload(ConversationMember.user))
        .execution_options(populate_existing=True)
        .where(Conversation.id == conversation_id)
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    my_member = next((m for m in conv.members if m.user_id == current_user.id), None)
    if not my_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this conversation.",
        )

    if conv.type == "note_to_self":
        my_member.last_read_message_id = None
        await db.execute(delete(Message).where(Message.conversation_id == conv.id))
        await db.commit()
        await manager.send_to_user(
            current_user.id,
            {"type": "group.updated", "conversation_id": conv.id},
        )
        return {"status": "cleared"}

    if conv.type == "group":
        return await remove_or_leave_group(
            conversation_id, current_user.id, current_user, db
        )

    member_ids = [m.user_id for m in conv.members]
    await db.delete(conv)
    await db.commit()
    await manager.broadcast_to_users(
        member_ids,
        {"type": "conversation.deleted", "conversation_id": conversation_id},
    )
    return {"status": "deleted"}
