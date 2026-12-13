from datetime import datetime, timedelta, timezone

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import AsyncSessionLocal, get_db
from app.models import (
    Conversation,
    ConversationMember,
    Message,
    MessageDeletion,
    MessageReaction,
    User,
    UserSession,
)
from app.schemas import (
    MarkReadRequest,
    MessageListResponse,
    MessagePublic,
    ReactionPublic,
    ReplyPreview,
    SendMessageRequest,
    ToggleReactionRequest,
)
from app.security import get_current_user
from app.ws_manager import manager

router = APIRouter(tags=["messages"])


def _message_eager_options():
    """Consistent eager-loading options for messages, quoted replies, and reactions."""
    return (
        selectinload(Message.sender),
        selectinload(Message.reply_to).selectinload(Message.sender),
        selectinload(Message.reactions).selectinload(MessageReaction.user),
    )


def _serialize_reactions(reactions: list[MessageReaction]) -> list[ReactionPublic]:
    """Convert MessageReaction ORM rows into public reaction payloads."""
    return [
        ReactionPublic(
            user_id=r.user_id,
            user_name=r.user.display_name if r.user else "User",
            emoji=r.emoji,
        )
        for r in reactions
    ]


def _to_message_public(
    msg: Message, client_temp_id: str | None = None
) -> MessagePublic:
    """Convert a Message ORM row to a serialized MessagePublic schema."""
    reply_preview = None
    if msg.reply_to is not None:
        reply_preview = ReplyPreview(
            id=msg.reply_to.id,
            sender_name=(
                msg.reply_to.sender.display_name if msg.reply_to.sender else None
            ),
            body=msg.reply_to.body or (msg.reply_to.attachment_url or "Attachment"),
            type=msg.reply_to.type,
        )

    return MessagePublic(
        id=msg.id,
        conversation_id=msg.conversation_id,
        sender_id=msg.sender_id,
        sender_name=msg.sender.display_name if msg.sender else None,
        type=msg.type,
        body=msg.body,
        reply_to_id=msg.reply_to_id,
        reply_to=reply_preview,
        attachment_url=msg.attachment_url,
        status=msg.status,
        expires_at=msg.expires_at,
        reactions=_serialize_reactions(msg.reactions),
        created_at=msg.created_at,
        client_temp_id=client_temp_id,
    )


async def _get_conversation_with_members(
    db: AsyncSession, conversation_id: str, user_id: str
) -> tuple[Conversation, list[ConversationMember], ConversationMember]:
    """Load a conversation and assert that user_id is a member."""
    conv = await db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.members))
        .where(Conversation.id == conversation_id)
    )
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found.",
        )

    my_member = next((m for m in conv.members if m.user_id == user_id), None)
    if not my_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not a member of this conversation.",
        )
    return conv, conv.members, my_member


async def _get_peer_user_ids(db: AsyncSession, user_id: str) -> set[str]:
    """Return all user IDs who share at least one conversation with user_id."""
    my_conv_ids = (
        await db.scalars(
            select(ConversationMember.conversation_id).where(
                ConversationMember.user_id == user_id
            )
        )
    ).all()
    if not my_conv_ids:
        return set()

    peer_ids = (
        await db.scalars(
            select(ConversationMember.user_id).where(
                ConversationMember.conversation_id.in_(my_conv_ids),
                ConversationMember.user_id != user_id,
            )
        )
    ).all()
    return set(peer_ids)


async def persist_and_broadcast_message(
    db: AsyncSession,
    sender: User,
    conversation_id: str,
    body: str,
    client_temp_id: str | None = None,
    reply_to_id: str | None = None,
    attachment_url: str | None = None,
    message_type: str = "text",
) -> MessagePublic:
    """Save a new message (text or attachment) to SQLite and broadcast via WebSockets."""
    cleaned = body.strip()
    if not cleaned and not attachment_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message body or attachment is required.",
        )

    conv, members, sender_member = await _get_conversation_with_members(
        db, conversation_id, sender.id
    )
    other_member_ids = [m.user_id for m in members if m.user_id != sender.id]

    if conv.type == "note_to_self":
        initial_status = "read"
    elif any(manager.is_user_connected(uid) for uid in other_member_ids):
        initial_status = "delivered"
    else:
        initial_status = "sent"

    resolved_reply_id: str | None = None
    if reply_to_id:
        reply_target = await db.scalar(
            select(Message).where(
                Message.id == reply_to_id,
                Message.conversation_id == conv.id,
            )
        )
        if reply_target:
            resolved_reply_id = reply_target.id

    now = datetime.now(timezone.utc)
    expires_at = (
        now + timedelta(seconds=conv.disappearing_ttl)
        if conv.disappearing_ttl
        else None
    )
    resolved_type = "attachment" if attachment_url else message_type

    msg = Message(
        conversation_id=conv.id,
        sender_id=sender.id,
        type=resolved_type,
        body=cleaned,
        reply_to_id=resolved_reply_id,
        attachment_url=attachment_url,
        status=initial_status,
        expires_at=expires_at,
        created_at=now,
    )
    db.add(msg)
    await db.flush()

    conv.updated_at = now
    sender_member.last_read_message_id = msg.id
    await db.commit()

    loaded = await db.scalar(
        select(Message)
        .options(*_message_eager_options())
        .where(Message.id == msg.id)
    )
    assert loaded is not None
    public_msg = _to_message_public(loaded, client_temp_id=client_temp_id)

    await manager.broadcast_to_users(
        [m.user_id for m in members],
        {
            "type": "message.new",
            "conversation_id": conv.id,
            "message": public_msg.model_dump(mode="json"),
        },
    )
    return public_msg


async def mark_conversation_as_read(
    db: AsyncSession,
    reader: User,
    conversation_id: str,
    last_message_id: str | None = None,
    send_receipt: bool = True,
) -> str | None:
    """Update last_read_message_id (clearing unread count) and optionally send read receipts."""
    conv, members, my_member = await _get_conversation_with_members(
        db, conversation_id, reader.id
    )

    latest_msg_id = last_message_id
    if not latest_msg_id:
        latest_msg_id = await db.scalar(
            select(Message.id)
            .where(Message.conversation_id == conv.id)
            .order_by(Message.created_at.desc())
            .limit(1)
        )

    if not latest_msg_id:
        return None

    my_member.last_read_message_id = latest_msg_id

    updated_any = False
    if send_receipt:
        unread_incoming = (
            await db.scalars(
                select(Message).where(
                    Message.conversation_id == conv.id,
                    Message.sender_id != reader.id,
                    Message.type != "system",
                    Message.status != "read",
                )
            )
        ).all()

        for msg in unread_incoming:
            msg.status = "read"
            updated_any = True

    await db.commit()

    if send_receipt and updated_any:
        other_ids = [m.user_id for m in members if m.user_id != reader.id]
        await manager.broadcast_to_users(
            other_ids,
            {
                "type": "message.read",
                "conversation_id": conv.id,
                "reader_id": reader.id,
                "last_read_message_id": latest_msg_id,
            },
        )

    return latest_msg_id


@router.get(
    "/api/conversations/{conversation_id}/messages",
    response_model=MessageListResponse,
)
async def list_messages(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MessageListResponse:
    """Return full chronological message history and unread divider info for a chat."""
    _, _, my_member = await _get_conversation_with_members(
        db, conversation_id, current_user.id
    )

    now = datetime.now(timezone.utc)
    hidden_ids = select(MessageDeletion.message_id).where(
        MessageDeletion.user_id == current_user.id
    )
    rows = (
        await db.scalars(
            select(Message)
            .options(*_message_eager_options())
            .where(
                Message.conversation_id == conversation_id,
                Message.id.notin_(hidden_ids),
                or_(Message.expires_at.is_(None), Message.expires_at > now),
            )
            .order_by(Message.created_at.asc())
        )
    ).all()

    # Determine first unread message ID before the client marks the chat as read.
    last_read_ts: datetime | None = None
    if my_member.last_read_message_id:
        for row in rows:
            if row.id == my_member.last_read_message_id:
                last_read_ts = row.created_at
                break

    first_unread_id: str | None = None
    unread_count = 0
    for row in rows:
        if row.type in ("system", "deleted") or row.sender_id == current_user.id:
            continue
        if last_read_ts is None or row.created_at > last_read_ts:
            if first_unread_id is None:
                first_unread_id = row.id
            unread_count += 1

    return MessageListResponse(
        messages=[_to_message_public(m) for m in rows],
        first_unread_message_id=first_unread_id,
        unread_count=unread_count,
    )


@router.post(
    "/api/conversations/{conversation_id}/messages",
    response_model=MessagePublic,
    status_code=status.HTTP_201_CREATED,
)
async def send_message_rest(
    conversation_id: str,
    payload: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MessagePublic:
    """REST fallback endpoint to send a message and broadcast it via WebSockets."""
    return await persist_and_broadcast_message(
        db,
        current_user,
        conversation_id,
        payload.body,
        client_temp_id=payload.client_temp_id,
        reply_to_id=payload.reply_to_id,
        attachment_url=payload.attachment_url,
        message_type=payload.message_type,
    )


@router.post("/api/messages/{message_id}/reactions", response_model=list[ReactionPublic])
async def toggle_reaction(
    message_id: str,
    payload: ToggleReactionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ReactionPublic]:
    """Add, replace, or toggle off the current user's emoji reaction on a message."""
    msg = await db.scalar(select(Message).where(Message.id == message_id))
    if not msg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found.",
        )

    _, members, _ = await _get_conversation_with_members(
        db, msg.conversation_id, current_user.id
    )

    existing = await db.scalar(
        select(MessageReaction).where(
            MessageReaction.message_id == msg.id,
            MessageReaction.user_id == current_user.id,
        )
    )
    emoji = payload.emoji.strip()
    if existing:
        if existing.emoji == emoji:
            await db.delete(existing)
        else:
            existing.emoji = emoji
    else:
        db.add(
            MessageReaction(
                message_id=msg.id,
                user_id=current_user.id,
                emoji=emoji,
            )
        )

    await db.commit()

    updated_reactions = (
        await db.scalars(
            select(MessageReaction)
            .options(selectinload(MessageReaction.user))
            .where(MessageReaction.message_id == msg.id)
            .order_by(MessageReaction.created_at.asc())
        )
    ).all()
    serialized = _serialize_reactions(list(updated_reactions))

    await manager.broadcast_to_users(
        [m.user_id for m in members],
        {
            "type": "message.reaction",
            "conversation_id": msg.conversation_id,
            "message_id": msg.id,
            "reactions": [r.model_dump(mode="json") for r in serialized],
        },
    )
    return serialized


@router.delete("/api/messages/{message_id}")
async def delete_message(
    message_id: str,
    scope: str = Query(default="everyone", pattern="^(me|everyone)$"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """
    Delete a message either for the current user only (`scope=me`, works on any message)
    or for everyone (`scope=everyone`, sender only, replaces body with 'This message was deleted').
    """
    msg = await db.scalar(select(Message).where(Message.id == message_id))
    if not msg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found.",
        )

    conv, members, my_member = await _get_conversation_with_members(
        db, msg.conversation_id, current_user.id
    )

    if scope == "me":
        existing_del = await db.scalar(
            select(MessageDeletion).where(
                MessageDeletion.message_id == msg.id,
                MessageDeletion.user_id == current_user.id,
            )
        )
        if not existing_del:
            db.add(MessageDeletion(message_id=msg.id, user_id=current_user.id))

        if my_member.last_read_message_id == msg.id:
            hidden_ids = select(MessageDeletion.message_id).where(
                MessageDeletion.user_id == current_user.id
            )
            prev_msg_id = await db.scalar(
                select(Message.id)
                .where(
                    Message.conversation_id == conv.id,
                    Message.id != msg.id,
                    Message.id.notin_(hidden_ids),
                )
                .order_by(Message.created_at.desc())
                .limit(1)
            )
            my_member.last_read_message_id = prev_msg_id

        await db.commit()
        await manager.send_to_user(
            current_user.id,
            {
                "type": "message.deleted",
                "scope": "me",
                "conversation_id": conv.id,
                "message_id": msg.id,
            },
        )
        return {"status": "deleted_for_me", "message_id": msg.id}

    # scope == "everyone"
    if msg.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own messages for everyone.",
        )

    msg.type = "deleted"
    msg.body = "This message was deleted"
    msg.attachment_url = None
    msg.reply_to_id = None
    await db.execute(delete(MessageReaction).where(MessageReaction.message_id == msg.id))
    await db.commit()

    loaded = await db.scalar(
        select(Message)
        .options(*_message_eager_options())
        .where(Message.id == msg.id)
    )
    assert loaded is not None
    public_msg = _to_message_public(loaded)

    await manager.broadcast_to_users(
        [m.user_id for m in members],
        {
            "type": "message.deleted",
            "scope": "everyone",
            "conversation_id": conv.id,
            "message_id": msg.id,
            "message": public_msg.model_dump(mode="json"),
        },
    )
    return {"status": "deleted_for_everyone", "message_id": msg.id}


@router.post("/api/conversations/{conversation_id}/read")
async def mark_read_rest(
    conversation_id: str,
    payload: MarkReadRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str | None]:
    """Mark all messages in the conversation as read by the current user."""
    last_id = await mark_conversation_as_read(
        db,
        current_user,
        conversation_id,
        last_message_id=payload.last_message_id if payload else None,
        send_receipt=payload.send_receipt if payload else True,
    )
    return {"status": "ok", "last_read_message_id": last_id}


async def _authenticate_ws_token(token: str) -> User | None:
    """Validate an opaque session token for a WebSocket connection."""
    async with AsyncSessionLocal() as db:
        session_row = await db.scalar(
            select(UserSession).where(UserSession.token == token)
        )
        if not session_row:
            return None

        expires_at = session_row.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= datetime.now(timezone.utc):
            return None

        return await db.scalar(select(User).where(User.id == session_row.user_id))


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str = Query(default=""),
) -> None:
    """Real-time WebSocket channel for messaging, receipts, typing, and presence."""
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    user = await _authenticate_ws_token(token)
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await manager.connect(user.id, websocket)

    # Mark user online, promote pending 'sent' messages to 'delivered', and notify peers.
    async with AsyncSessionLocal() as db:
        db_user = await db.scalar(select(User).where(User.id == user.id))
        now = datetime.now(timezone.utc)
        if db_user:
            db_user.is_online = True
            db_user.last_seen_at = now

        my_conv_ids = (
            await db.scalars(
                select(ConversationMember.conversation_id).where(
                    ConversationMember.user_id == user.id
                )
            )
        ).all()

        delivered_notifications: list[tuple[str, str, str]] = []
        if my_conv_ids:
            pending_msgs = (
                await db.scalars(
                    select(Message).where(
                        Message.conversation_id.in_(my_conv_ids),
                        Message.sender_id != user.id,
                        Message.type != "system",
                        Message.status == "sent",
                    )
                )
            ).all()
            for msg in pending_msgs:
                msg.status = "delivered"
                if msg.sender_id:
                    delivered_notifications.append(
                        (msg.sender_id, msg.conversation_id, msg.id)
                    )

        await db.commit()
        peer_ids = await _get_peer_user_ids(db, user.id)

    for sender_id, conv_id, msg_id in delivered_notifications:
        await manager.send_to_user(
            sender_id,
            {
                "type": "message.delivered",
                "conversation_id": conv_id,
                "message_id": msg_id,
            },
        )

    await manager.broadcast_to_users(
        peer_ids,
        {
            "type": "presence.update",
            "user_id": user.id,
            "is_online": True,
            "last_seen_at": now.isoformat(),
        },
    )

    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("type")

            if event_type == "message.send":
                conv_id = data.get("conversation_id")
                body = data.get("body", "")
                client_temp_id = data.get("client_temp_id")
                reply_to_id = data.get("reply_to_id")
                attachment_url = data.get("attachment_url")
                message_type = data.get("message_type", "text")
                if not isinstance(conv_id, str) or not isinstance(body, str):
                    continue
                async with AsyncSessionLocal() as db:
                    sender = await db.scalar(select(User).where(User.id == user.id))
                    if sender and (body.strip() or attachment_url):
                        await persist_and_broadcast_message(
                            db,
                            sender,
                            conv_id,
                            body,
                            client_temp_id=client_temp_id,
                            reply_to_id=reply_to_id if isinstance(reply_to_id, str) else None,
                            attachment_url=attachment_url if isinstance(attachment_url, str) else None,
                            message_type=message_type if isinstance(message_type, str) else "text",
                        )

            elif event_type in ("typing.start", "typing.stop"):
                conv_id = data.get("conversation_id")
                if not isinstance(conv_id, str):
                    continue
                async with AsyncSessionLocal() as db:
                    members = (
                        await db.scalars(
                            select(ConversationMember).where(
                                ConversationMember.conversation_id == conv_id
                            )
                        )
                    ).all()
                    member_ids = {m.user_id for m in members}
                    if user.id in member_ids:
                        await manager.broadcast_to_users(
                            member_ids - {user.id},
                            {
                                "type": event_type,
                                "conversation_id": conv_id,
                                "user_id": user.id,
                                "display_name": user.display_name,
                            },
                        )

            elif event_type == "message.read":
                conv_id = data.get("conversation_id")
                last_msg_id = data.get("last_message_id")
                send_receipt = bool(data.get("send_receipt", True))
                if not isinstance(conv_id, str):
                    continue
                async with AsyncSessionLocal() as db:
                    reader = await db.scalar(select(User).where(User.id == user.id))
                    if reader:
                        await mark_conversation_as_read(
                            db,
                            reader,
                            conv_id,
                            last_message_id=last_msg_id,
                            send_receipt=send_receipt,
                        )

    except WebSocketDisconnect:
        pass
    finally:
        all_tabs_closed = manager.disconnect(user.id, websocket)
        if all_tabs_closed:
            async with AsyncSessionLocal() as db:
                db_user = await db.scalar(select(User).where(User.id == user.id))
                off_time = datetime.now(timezone.utc)
                if db_user:
                    db_user.is_online = False
                    db_user.last_seen_at = off_time
                    await db.commit()
                peer_ids = await _get_peer_user_ids(db, user.id)

            await manager.broadcast_to_users(
                peer_ids,
                {
                    "type": "presence.update",
                    "user_id": user.id,
                    "is_online": False,
                    "last_seen_at": off_time.isoformat(),
                },
            )
