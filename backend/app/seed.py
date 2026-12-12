from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    Contact,
    Conversation,
    ConversationMember,
    Message,
    MessageReaction,
    User,
)


async def seed_database(session: AsyncSession) -> bool:
    """
    Populate the SQLite database with realistic Signal demo data if no users exist.

    Returns True if seed data was inserted, False if the database was already populated.
    """
    user_count = await session.scalar(select(func.count()).select_from(User))
    if user_count and user_count > 0:
        return False

    now = datetime.now(timezone.utc)

    # 1. Seed Users (primary demo account matches the Signal Desktop profile)
    sansar = User(
        phone_number="+91 94167 27720",
        username="sansar",
        display_name="Sansar",
        about="Building secure messaging with Signal UX",
        avatar_color="#3A76F0",
        is_online=True,
        last_seen_at=now,
    )
    tamanjot = User(
        phone_number="+91 73473 31955",
        username="tamanjot",
        display_name="Tamanjot Kaur",
        about="Available",
        avatar_color="#7C5CFC",
        is_online=True,
        last_seen_at=now - timedelta(minutes=1),
    )
    aarav = User(
        phone_number="+91 98111 44556",
        username="aarav",
        display_name="Aarav Sharma",
        about="At work",
        avatar_color="#0E9F6E",
        is_online=False,
        last_seen_at=now - timedelta(minutes=12),
    )
    maya = User(
        phone_number="+1 415 555 0142",
        username="maya",
        display_name="Maya Lin",
        about="Product Design",
        avatar_color="#E02424",
        is_online=True,
        last_seen_at=now,
    )
    elena = User(
        phone_number="+44 7700 900412",
        username="elena",
        display_name="Elena Rostova",
        about="Battery about to die",
        avatar_color="#D97706",
        is_online=False,
        last_seen_at=now - timedelta(hours=2),
    )

    session.add_all([sansar, tamanjot, aarav, maya, elena])
    await session.flush()

    # 2. Seed Contacts for Sansar
    session.add_all(
        [
            Contact(owner_id=sansar.id, contact_user_id=tamanjot.id),
            Contact(owner_id=sansar.id, contact_user_id=aarav.id),
            Contact(owner_id=sansar.id, contact_user_id=maya.id),
            Contact(owner_id=sansar.id, contact_user_id=elena.id),
            Contact(owner_id=tamanjot.id, contact_user_id=sansar.id),
        ]
    )

    # 3. Seed Conversations
    direct_tamanjot = Conversation(
        type="direct",
        created_by=sansar.id,
        created_at=now - timedelta(minutes=50),
        updated_at=now - timedelta(minutes=1),
    )
    group_hi = Conversation(
        type="group",
        name="hi",
        created_by=sansar.id,
        created_at=now - timedelta(minutes=40),
        updated_at=now - timedelta(minutes=18),
    )
    note_to_self = Conversation(
        type="note_to_self",
        name="Note to Self",
        created_by=sansar.id,
        created_at=now - timedelta(minutes=30),
        updated_at=now - timedelta(minutes=19),
    )
    group_hello = Conversation(
        type="group",
        name="hello",
        created_by=sansar.id,
        created_at=now - timedelta(minutes=60),
        updated_at=now - timedelta(minutes=45),
    )
    direct_aarav = Conversation(
        type="direct",
        created_by=aarav.id,
        created_at=now - timedelta(hours=3),
        updated_at=now - timedelta(hours=1),
    )

    session.add_all(
        [direct_tamanjot, group_hi, note_to_self, group_hello, direct_aarav]
    )
    await session.flush()

    # 4. Seed Messages (created before setting last_read_message_id so unread counts work accurately)
    m_tam_sys = Message(
        conversation_id=direct_tamanjot.id,
        sender_id=None,
        type="system",
        body="You started this chat with +91 73473 31955",
        status="read",
        created_at=now - timedelta(minutes=20),
    )
    m_tam_1 = Message(
        conversation_id=direct_tamanjot.id,
        sender_id=sansar.id,
        type="text",
        body="hi",
        status="read",
        created_at=now - timedelta(minutes=10),
    )
    m_tam_2 = Message(
        conversation_id=direct_tamanjot.id,
        sender_id=sansar.id,
        type="text",
        body="😄😄",
        status="read",
        created_at=now - timedelta(minutes=8),
    )
    m_tam_3 = Message(
        conversation_id=direct_tamanjot.id,
        sender_id=tamanjot.id,
        type="text",
        body="Hey there!",
        status="delivered",
        created_at=now - timedelta(minutes=4),
    )
    m_tam_4 = Message(
        conversation_id=direct_tamanjot.id,
        sender_id=tamanjot.id,
        type="text",
        body="🤭",
        status="delivered",
        created_at=now - timedelta(minutes=1),
    )

    m_hi_sys = Message(
        conversation_id=group_hi.id,
        sender_id=None,
        type="system",
        body="You created the group",
        status="read",
        created_at=now - timedelta(minutes=39),
    )
    m_hi_1 = Message(
        conversation_id=group_hi.id,
        sender_id=sansar.id,
        type="text",
        body="hello",
        status="delivered",
        created_at=now - timedelta(minutes=18),
    )

    m_note_1 = Message(
        conversation_id=note_to_self.id,
        sender_id=sansar.id,
        type="text",
        body="Remember to verify safety numbers and deploy FastAPI + Next.js",
        status="read",
        created_at=now - timedelta(minutes=19),
    )

    m_hello_sys = Message(
        conversation_id=group_hello.id,
        sender_id=None,
        type="system",
        body="You created the group",
        status="read",
        created_at=now - timedelta(minutes=59),
    )
    m_hello_1 = Message(
        conversation_id=group_hello.id,
        sender_id=sansar.id,
        type="text",
        body="hi",
        status="delivered",
        created_at=now - timedelta(minutes=45),
    )

    m_aarav_1 = Message(
        conversation_id=direct_aarav.id,
        sender_id=aarav.id,
        type="text",
        body="Did you finish the SQLite schema for the Signal clone?",
        status="read",
        created_at=now - timedelta(hours=1, minutes=5),
    )
    m_aarav_2 = Message(
        conversation_id=direct_aarav.id,
        sender_id=sansar.id,
        type="text",
        body="Yes! Just seeded users, contacts, conversations, and messages.",
        status="read",
        created_at=now - timedelta(hours=1),
    )

    session.add_all(
        [
            m_tam_sys,
            m_tam_1,
            m_tam_2,
            m_tam_3,
            m_tam_4,
            m_hi_sys,
            m_hi_1,
            m_note_1,
            m_hello_sys,
            m_hello_1,
            m_aarav_1,
            m_aarav_2,
        ]
    )
    await session.flush()

    # 5. Seed Conversation Memberships
    session.add_all(
        [
            # Direct: Sansar <-> Tamanjot (Sansar has read up to m_tam_2, leaving 2 unread)
            ConversationMember(
                conversation_id=direct_tamanjot.id,
                user_id=sansar.id,
                role="member",
                last_read_message_id=m_tam_2.id,
            ),
            ConversationMember(
                conversation_id=direct_tamanjot.id,
                user_id=tamanjot.id,
                role="member",
                last_read_message_id=m_tam_4.id,
            ),
            # Group: hi
            ConversationMember(
                conversation_id=group_hi.id,
                user_id=sansar.id,
                role="admin",
                last_read_message_id=m_hi_1.id,
            ),
            ConversationMember(
                conversation_id=group_hi.id,
                user_id=aarav.id,
                role="member",
                last_read_message_id=m_hi_sys.id,
            ),
            ConversationMember(
                conversation_id=group_hi.id,
                user_id=maya.id,
                role="member",
                last_read_message_id=m_hi_sys.id,
            ),
            # Note to Self
            ConversationMember(
                conversation_id=note_to_self.id,
                user_id=sansar.id,
                role="admin",
                last_read_message_id=m_note_1.id,
            ),
            # Group: hello
            ConversationMember(
                conversation_id=group_hello.id,
                user_id=sansar.id,
                role="admin",
                last_read_message_id=m_hello_1.id,
            ),
            ConversationMember(
                conversation_id=group_hello.id,
                user_id=tamanjot.id,
                role="member",
                last_read_message_id=m_hello_sys.id,
            ),
            ConversationMember(
                conversation_id=group_hello.id,
                user_id=elena.id,
                role="member",
                last_read_message_id=m_hello_sys.id,
            ),
            # Direct: Sansar <-> Aarav
            ConversationMember(
                conversation_id=direct_aarav.id,
                user_id=sansar.id,
                role="member",
                last_read_message_id=m_aarav_2.id,
            ),
            ConversationMember(
                conversation_id=direct_aarav.id,
                user_id=aarav.id,
                role="member",
                last_read_message_id=m_aarav_2.id,
            ),
        ]
    )

    # 6. Seed a sample reaction
    session.add(
        MessageReaction(
            message_id=m_aarav_2.id,
            user_id=aarav.id,
            emoji="👍",
        )
    )

    await session.commit()
    return True
