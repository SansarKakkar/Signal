from datetime import datetime, timedelta, timezone
from urllib.parse import quote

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


def _portrait_avatar(
    bg: str, shirt: str, hair: str, skin: str, glasses: bool = False
) -> str:
    """Build a crisp, self-contained illustrated SVG avatar data URL."""
    glasses_svg = (
        '<rect x="44" y="45" width="14" height="10" rx="3" fill="none" stroke="#1F2937" stroke-width="2.2"/>'
        '<rect x="62" y="45" width="14" height="10" rx="3" fill="none" stroke="#1F2937" stroke-width="2.2"/>'
        '<line x1="58" y1="50" x2="62" y2="50" stroke="#1F2937" stroke-width="2.2"/>'
        if glasses
        else ""
    )
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'
        f'<rect width="120" height="120" rx="60" fill="{bg}"/>'
        f'<path d="M24 120c4-24 18-34 36-34s32 10 36 34Z" fill="{shirt}"/>'
        f'<circle cx="60" cy="50" r="24" fill="{hair}"/>'
        f'<circle cx="60" cy="53" r="20" fill="{skin}"/>'
        f'<path d="M39 48c2-15 14-22 23-22 11 0 19 8 20 20-7-6-16-8-25-7-8 1-14 4-18 9Z" fill="{hair}"/>'
        f'<circle cx="51" cy="51" r="2.3" fill="#1F2937"/>'
        f'<circle cx="69" cy="51" r="2.3" fill="#1F2937"/>'
        f'<path d="M53 61c4 4 10 4 14 0" fill="none" stroke="#1F2937" stroke-width="2.3" stroke-linecap="round"/>'
        f"{glasses_svg}"
        f"</svg>"
    )
    return f"data:image/svg+xml;utf8,{quote(svg)}"


def _group_avatar(bg: str, fg: str, icon_kind: str) -> str:
    """Build a crisp SVG group profile picture data URL."""
    if icon_kind == "code":
        glyph = (
            f'<path d="M44 48 30 60l14 12M76 48l14 12-14 12M65 42 55 78" '
            f'fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>'
        )
    elif icon_kind == "design":
        glyph = (
            f'<circle cx="48" cy="52" r="14" fill="none" stroke="{fg}" stroke-width="6"/>'
            f'<rect x="56" y="48" width="28" height="28" rx="6" fill="none" stroke="{fg}" stroke-width="6"/>'
        )
    else:
        glyph = (
            f'<path d="M26 82 50 44l16 22 10-14 18 30Z" '
            f'fill="none" stroke="{fg}" stroke-width="6" stroke-linejoin="round"/>'
            f'<circle cx="76" cy="38" r="7" fill="{fg}"/>'
        )
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'
        f'<rect width="120" height="120" rx="60" fill="{bg}"/>'
        f"{glyph}"
        f"</svg>"
    )
    return f"data:image/svg+xml;utf8,{quote(svg)}"


async def seed_database(session: AsyncSession) -> bool:
    """
    Populate the SQLite database with rich fictional Signal demo data if empty.

    Returns True if seed data was inserted, False if the database was already populated.
    """
    user_count = await session.scalar(select(func.count()).select_from(User))
    if user_count and user_count > 0:
        return False

    now = datetime.now(timezone.utc)

    # 1. Seed 8 fictional demo users, all with illustrated profile pictures
    alex = User(
        phone_number="+1 415 555 0101",
        username="alex",
        display_name="Alex Mercer",
        about="Building privacy-first software",
        avatar_color="#3A76F0",
        avatar_url=_portrait_avatar("#DBEAFE", "#2C6BED", "#1E293B", "#F5CBA7", glasses=True),
        is_online=True,
        last_seen_at=now,
    )
    maya = User(
        phone_number="+1 415 555 0142",
        username="maya",
        display_name="Maya Lin",
        about="Product Design · San Francisco",
        avatar_color="#E02424",
        avatar_url=_portrait_avatar("#FCE7F3", "#DB2777", "#111827", "#FDE2C8"),
        is_online=True,
        last_seen_at=now - timedelta(minutes=1),
    )
    liam = User(
        phone_number="+1 212 555 0178",
        username="liam",
        display_name="Liam O'Connor",
        about="Coffee & distributed systems",
        avatar_color="#0E9F6E",
        avatar_url=_portrait_avatar("#D1FAE5", "#059669", "#92400E", "#FAD7B8", glasses=True),
        is_online=True,
        last_seen_at=now - timedelta(minutes=3),
    )
    priya = User(
        phone_number="+1 650 555 0194",
        username="priya",
        display_name="Priya Nair",
        about="In deep focus until 4 PM",
        avatar_color="#7C5CFC",
        avatar_url=_portrait_avatar("#EDE9FE", "#6D28D9", "#1F2937", "#D9A074"),
        is_online=False,
        last_seen_at=now - timedelta(minutes=14),
    )
    elena = User(
        phone_number="+44 20 7946 0192",
        username="elena",
        display_name="Elena Rostova",
        about="London · Traveling this week",
        avatar_color="#D97706",
        avatar_url=_portrait_avatar("#FEF3C7", "#D97706", "#B45309", "#FBE4D0"),
        is_online=False,
        last_seen_at=now - timedelta(hours=2),
    )
    noah = User(
        phone_number="+1 310 555 0133",
        username="noah",
        display_name="Noah Kim",
        about="Available",
        avatar_color="#0891B2",
        avatar_url=_portrait_avatar("#CFFAFE", "#0891B2", "#0F172A", "#F5CBA7"),
        is_online=True,
        last_seen_at=now,
    )
    sofia = User(
        phone_number="+1 305 555 0165",
        username="sofia",
        display_name="Sofia Alvarez",
        about="Typography & dark themes",
        avatar_color="#DB2777",
        avatar_url=_portrait_avatar("#FFE4E6", "#E11D48", "#3F2E21", "#EAB893", glasses=True),
        is_online=False,
        last_seen_at=now - timedelta(minutes=45),
    )
    marcus = User(
        phone_number="+1 206 555 0189",
        username="marcus",
        display_name="Marcus Vance",
        about="On-call rotation",
        avatar_color="#4F46E5",
        avatar_url=_portrait_avatar("#E0E7FF", "#4338CA", "#1E1B4B", "#8D5524"),
        is_online=False,
        last_seen_at=now - timedelta(days=1),
    )

    session.add_all([alex, maya, liam, priya, elena, noah, sofia, marcus])
    await session.flush()

    # 2. Seed Contacts
    session.add_all(
        [
            Contact(owner_id=alex.id, contact_user_id=maya.id),
            Contact(owner_id=alex.id, contact_user_id=liam.id),
            Contact(owner_id=alex.id, contact_user_id=priya.id),
            Contact(owner_id=alex.id, contact_user_id=elena.id),
            Contact(owner_id=alex.id, contact_user_id=noah.id),
            Contact(owner_id=alex.id, contact_user_id=sofia.id),
            Contact(owner_id=alex.id, contact_user_id=marcus.id),
            Contact(owner_id=maya.id, contact_user_id=alex.id),
            Contact(owner_id=maya.id, contact_user_id=sofia.id),
            Contact(owner_id=maya.id, contact_user_id=liam.id),
            Contact(owner_id=maya.id, contact_user_id=noah.id),
            Contact(owner_id=liam.id, contact_user_id=alex.id),
            Contact(owner_id=liam.id, contact_user_id=priya.id),
            Contact(owner_id=priya.id, contact_user_id=alex.id),
        ]
    )

    # 3. Seed Conversations (Direct 1:1s, 3 Groups with custom profile pics, and Note to Self)
    direct_maya = Conversation(
        type="direct",
        created_by=alex.id,
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(minutes=1),
    )
    group_eng = Conversation(
        type="group",
        name="Core Engineering",
        avatar_url=_group_avatar("#DBEAFE", "#1D4ED8", "code"),
        created_by=alex.id,
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(minutes=4),
    )
    note_alex = Conversation(
        type="note_to_self",
        name="Note to Self",
        created_by=alex.id,
        created_at=now - timedelta(hours=8),
        updated_at=now - timedelta(minutes=15),
    )
    group_design = Conversation(
        type="group",
        name="Design & Product",
        avatar_url=_group_avatar("#FCE7F3", "#BE185D", "design"),
        created_by=maya.id,
        created_at=now - timedelta(days=1, hours=6),
        updated_at=now - timedelta(minutes=22),
    )
    direct_liam = Conversation(
        type="direct",
        created_by=liam.id,
        created_at=now - timedelta(days=1, hours=2),
        updated_at=now - timedelta(minutes=38),
    )
    group_hike = Conversation(
        type="group",
        name="Weekend Hike",
        avatar_url=_group_avatar("#D1FAE5", "#047857", "hike"),
        created_by=noah.id,
        created_at=now - timedelta(days=3),
        updated_at=now - timedelta(hours=2),
    )
    direct_priya = Conversation(
        type="direct",
        created_by=priya.id,
        created_at=now - timedelta(days=1, hours=5),
        updated_at=now - timedelta(hours=4),
    )
    direct_noah = Conversation(
        type="direct",
        created_by=noah.id,
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(hours=6),
    )
    direct_elena = Conversation(
        type="direct",
        created_by=alex.id,
        created_at=now - timedelta(days=3),
        updated_at=now - timedelta(days=1, hours=1),
    )
    note_maya = Conversation(
        type="note_to_self",
        name="Note to Self",
        created_by=maya.id,
        created_at=now - timedelta(hours=5),
        updated_at=now - timedelta(hours=5),
    )

    session.add_all(
        [
            direct_maya,
            group_eng,
            note_alex,
            group_design,
            direct_liam,
            group_hike,
            direct_priya,
            direct_noah,
            direct_elena,
            note_maya,
        ]
    )
    await session.flush()

    # 4. Seed Rich Messages (multi-day history, replies, emojis, unread threads)
    m_maya_sys = Message(
        conversation_id=direct_maya.id,
        sender_id=None,
        type="system",
        body="You started this chat with +1 415 555 0142",
        status="read",
        created_at=now - timedelta(days=2),
    )
    m_maya_0 = Message(
        conversation_id=direct_maya.id,
        sender_id=maya.id,
        type="text",
        body="Morning! Did you get a chance to check the Signal Desktop layout specs?",
        status="read",
        created_at=now - timedelta(days=1, hours=4),
    )
    m_maya_0b = Message(
        conversation_id=direct_maya.id,
        sender_id=alex.id,
        type="text",
        body="Yes! Matched the 60px rail, pill search bar, and blue bubbles.",
        status="read",
        created_at=now - timedelta(days=1, hours=3, minutes=50),
    )
    m_maya_1 = Message(
        conversation_id=direct_maya.id,
        sender_id=alex.id,
        type="text",
        body="Hey Maya! Just finished polishing dark mode and message reactions too.",
        status="read",
        created_at=now - timedelta(minutes=25),
    )
    m_maya_2 = Message(
        conversation_id=direct_maya.id,
        sender_id=alex.id,
        type="text",
        body="😄🔥",
        status="read",
        created_at=now - timedelta(minutes=23),
    )
    m_maya_3 = Message(
        conversation_id=direct_maya.id,
        sender_id=maya.id,
        type="text",
        body="Looks super clean! Are we still syncing at 3 PM?",
        status="delivered",
        created_at=now - timedelta(minutes=3),
    )
    m_maya_4 = Message(
        conversation_id=direct_maya.id,
        sender_id=maya.id,
        type="text",
        body="🙌",
        status="delivered",
        created_at=now - timedelta(minutes=1),
    )

    # Core Engineering (5 messages + system)
    m_eng_sys = Message(
        conversation_id=group_eng.id,
        sender_id=None,
        type="system",
        body="Alex Mercer created the group",
        status="read",
        created_at=now - timedelta(days=2),
    )
    m_eng_0 = Message(
        conversation_id=group_eng.id,
        sender_id=priya.id,
        type="text",
        body="SQLite foreign key cascade PRAGMA is enabled on every connection.",
        status="read",
        created_at=now - timedelta(days=1, hours=2),
    )
    m_eng_1 = Message(
        conversation_id=group_eng.id,
        sender_id=alex.id,
        type="text",
        body="WebSocket presence, typing dots, and read receipts are live on staging.",
        status="read",
        created_at=now - timedelta(minutes=35),
    )
    m_eng_2 = Message(
        conversation_id=group_eng.id,
        sender_id=liam.id,
        type="text",
        body="Awesome — latency looks under 20ms on local SQLite.",
        status="read",
        created_at=now - timedelta(minutes=12),
    )
    m_eng_3 = Message(
        conversation_id=group_eng.id,
        sender_id=noah.id,
        type="text",
        body="Nice! I'll run load tests right after lunch.",
        status="delivered",
        created_at=now - timedelta(minutes=4),
    )

    # Note to Self
    m_note_alex_1 = Message(
        conversation_id=note_alex.id,
        sender_id=alex.id,
        type="text",
        body="Checklist: verify safety numbers, test disappearing messages, review group admin roles.",
        status="read",
        created_at=now - timedelta(hours=3),
    )
    m_note_alex_2 = Message(
        conversation_id=note_alex.id,
        sender_id=alex.id,
        type="text",
        body="Demo OTP is 123456 for any new phone/username signup.",
        status="read",
        created_at=now - timedelta(minutes=15),
    )
    m_note_maya_1 = Message(
        conversation_id=note_maya.id,
        sender_id=maya.id,
        type="text",
        body="Palette: #2C6BED Signal blue, #E9E9EB incoming bubble, #121315 dark canvas.",
        status="read",
        created_at=now - timedelta(hours=5),
    )

    # Design & Product (4 messages + system)
    m_design_sys = Message(
        conversation_id=group_design.id,
        sender_id=None,
        type="system",
        body="Maya Lin created the group",
        status="read",
        created_at=now - timedelta(days=1, hours=6),
    )
    m_design_1 = Message(
        conversation_id=group_design.id,
        sender_id=maya.id,
        type="text",
        body="Shared the updated Signal Desktop rail icons and avatar circles!",
        status="read",
        created_at=now - timedelta(minutes=40),
    )
    m_design_2 = Message(
        conversation_id=group_design.id,
        sender_id=sofia.id,
        type="text",
        body="The hairline dividers and pill search bar look spot on.",
        status="read",
        created_at=now - timedelta(minutes=32),
    )
    m_design_3 = Message(
        conversation_id=group_design.id,
        sender_id=elena.id,
        type="text",
        body="Love the dark mode contrast on incoming bubbles too.",
        status="read",
        created_at=now - timedelta(minutes=26),
    )
    m_design_4 = Message(
        conversation_id=group_design.id,
        sender_id=alex.id,
        type="text",
        body="Agreed, shipping this layout today!",
        status="delivered",
        created_at=now - timedelta(minutes=22),
    )

    # Liam O'Connor 1:1
    m_liam_1 = Message(
        conversation_id=direct_liam.id,
        sender_id=liam.id,
        type="text",
        body="Did you keep database-backed sessions instead of JWT?",
        status="read",
        created_at=now - timedelta(minutes=50),
    )
    m_liam_2 = Message(
        conversation_id=direct_liam.id,
        sender_id=alex.id,
        type="text",
        body="Yep! Stored in SQLite `sessions` table so logout revokes immediately.",
        status="read",
        created_at=now - timedelta(minutes=42),
    )
    m_liam_3 = Message(
        conversation_id=direct_liam.id,
        sender_id=liam.id,
        type="text",
        body="Smart call — makes multi-tab WebSocket auth super predictable.",
        status="read",
        created_at=now - timedelta(minutes=38),
    )

    # Weekend Hike (4 messages + system)
    m_hike_sys = Message(
        conversation_id=group_hike.id,
        sender_id=None,
        type="system",
        body="Noah Kim created the group",
        status="read",
        created_at=now - timedelta(days=3),
    )
    m_hike_1 = Message(
        conversation_id=group_hike.id,
        sender_id=noah.id,
        type="text",
        body="Trailhead meetup at 7:30 AM Saturday?",
        status="read",
        created_at=now - timedelta(hours=4),
    )
    m_hike_2 = Message(
        conversation_id=group_hike.id,
        sender_id=marcus.id,
        type="text",
        body="Count me in! Bringing extra water and trail mix.",
        status="read",
        created_at=now - timedelta(hours=3, minutes=20),
    )
    m_hike_3 = Message(
        conversation_id=group_hike.id,
        sender_id=maya.id,
        type="text",
        body="I'll bring my camera for sunrise shots at the ridge!",
        status="read",
        created_at=now - timedelta(hours=2),
    )

    # Priya Nair 1:1
    m_priya_1 = Message(
        conversation_id=direct_priya.id,
        sender_id=priya.id,
        type="text",
        body="Reviewed the FastAPI schemas — clean separation between contacts and users.",
        status="read",
        created_at=now - timedelta(hours=4, minutes=15),
    )
    m_priya_2 = Message(
        conversation_id=direct_priya.id,
        sender_id=alex.id,
        type="text",
        body="Thanks Priya! Also added Delete for me & Delete for everyone.",
        status="delivered",
        created_at=now - timedelta(hours=4),
    )

    # Noah Kim 1:1
    m_noah_1 = Message(
        conversation_id=direct_noah.id,
        sender_id=noah.id,
        type="text",
        body="Hey Alex, let me know when the new group avatars are pushed.",
        status="read",
        created_at=now - timedelta(hours=6, minutes=10),
    )
    m_noah_2 = Message(
        conversation_id=direct_noah.id,
        sender_id=alex.id,
        type="text",
        body="Just added custom avatars for all 8 users and all 3 groups!",
        status="read",
        created_at=now - timedelta(hours=6),
    )

    # Elena Rostova 1:1
    m_elena_1 = Message(
        conversation_id=direct_elena.id,
        sender_id=alex.id,
        type="text",
        body="Safe flight to London! Ping when you land.",
        status="read",
        created_at=now - timedelta(days=1, hours=2),
    )
    m_elena_2 = Message(
        conversation_id=direct_elena.id,
        sender_id=elena.id,
        type="text",
        body="Just landed at Heathrow — catch up tomorrow!",
        status="read",
        created_at=now - timedelta(days=1, hours=1),
    )

    all_messages = [
        m_maya_sys,
        m_maya_0,
        m_maya_0b,
        m_maya_1,
        m_maya_2,
        m_maya_3,
        m_maya_4,
        m_eng_sys,
        m_eng_0,
        m_eng_1,
        m_eng_2,
        m_eng_3,
        m_note_alex_1,
        m_note_alex_2,
        m_note_maya_1,
        m_design_sys,
        m_design_1,
        m_design_2,
        m_design_3,
        m_design_4,
        m_liam_1,
        m_liam_2,
        m_liam_3,
        m_hike_sys,
        m_hike_1,
        m_hike_2,
        m_hike_3,
        m_priya_1,
        m_priya_2,
        m_noah_1,
        m_noah_2,
        m_elena_1,
        m_elena_2,
    ]
    session.add_all(all_messages)
    await session.flush()

    # Add realistic quoted replies
    m_maya_3.reply_to_id = m_maya_1.id
    m_liam_3.reply_to_id = m_liam_2.id

    # 5. Seed Conversation Memberships
    session.add_all(
        [
            # Direct: Alex <-> Maya (Alex has 2 unread)
            ConversationMember(
                conversation_id=direct_maya.id,
                user_id=alex.id,
                role="member",
                last_read_message_id=m_maya_2.id,
            ),
            ConversationMember(
                conversation_id=direct_maya.id,
                user_id=maya.id,
                role="member",
                last_read_message_id=m_maya_4.id,
            ),
            # Group: Core Engineering (Alex has 1 unread)
            ConversationMember(
                conversation_id=group_eng.id,
                user_id=alex.id,
                role="admin",
                last_read_message_id=m_eng_2.id,
            ),
            ConversationMember(
                conversation_id=group_eng.id,
                user_id=liam.id,
                role="member",
                last_read_message_id=m_eng_3.id,
            ),
            ConversationMember(
                conversation_id=group_eng.id,
                user_id=priya.id,
                role="member",
                last_read_message_id=m_eng_1.id,
            ),
            ConversationMember(
                conversation_id=group_eng.id,
                user_id=noah.id,
                role="member",
                last_read_message_id=m_eng_3.id,
            ),
            # Note to Self
            ConversationMember(
                conversation_id=note_alex.id,
                user_id=alex.id,
                role="admin",
                last_read_message_id=m_note_alex_2.id,
            ),
            ConversationMember(
                conversation_id=note_maya.id,
                user_id=maya.id,
                role="admin",
                last_read_message_id=m_note_maya_1.id,
            ),
            # Group: Design & Product
            ConversationMember(
                conversation_id=group_design.id,
                user_id=maya.id,
                role="admin",
                last_read_message_id=m_design_4.id,
            ),
            ConversationMember(
                conversation_id=group_design.id,
                user_id=alex.id,
                role="member",
                last_read_message_id=m_design_4.id,
            ),
            ConversationMember(
                conversation_id=group_design.id,
                user_id=sofia.id,
                role="member",
                last_read_message_id=m_design_3.id,
            ),
            ConversationMember(
                conversation_id=group_design.id,
                user_id=elena.id,
                role="member",
                last_read_message_id=m_design_2.id,
            ),
            # Direct: Alex <-> Liam
            ConversationMember(
                conversation_id=direct_liam.id,
                user_id=alex.id,
                role="member",
                last_read_message_id=m_liam_2.id,
            ),
            ConversationMember(
                conversation_id=direct_liam.id,
                user_id=liam.id,
                role="member",
                last_read_message_id=m_liam_3.id,
            ),
            # Group: Weekend Hike
            ConversationMember(
                conversation_id=group_hike.id,
                user_id=noah.id,
                role="admin",
                last_read_message_id=m_hike_3.id,
            ),
            ConversationMember(
                conversation_id=group_hike.id,
                user_id=alex.id,
                role="member",
                last_read_message_id=m_hike_3.id,
            ),
            ConversationMember(
                conversation_id=group_hike.id,
                user_id=maya.id,
                role="member",
                last_read_message_id=m_hike_3.id,
            ),
            ConversationMember(
                conversation_id=group_hike.id,
                user_id=marcus.id,
                role="member",
                last_read_message_id=m_hike_2.id,
            ),
            # Direct: Alex <-> Priya
            ConversationMember(
                conversation_id=direct_priya.id,
                user_id=alex.id,
                role="member",
                last_read_message_id=m_priya_2.id,
            ),
            ConversationMember(
                conversation_id=direct_priya.id,
                user_id=priya.id,
                role="member",
                last_read_message_id=m_priya_1.id,
            ),
            # Direct: Alex <-> Noah
            ConversationMember(
                conversation_id=direct_noah.id,
                user_id=alex.id,
                role="member",
                last_read_message_id=m_noah_2.id,
            ),
            ConversationMember(
                conversation_id=direct_noah.id,
                user_id=noah.id,
                role="member",
                last_read_message_id=m_noah_2.id,
            ),
            # Direct: Alex <-> Elena
            ConversationMember(
                conversation_id=direct_elena.id,
                user_id=alex.id,
                role="member",
                last_read_message_id=m_elena_2.id,
            ),
            ConversationMember(
                conversation_id=direct_elena.id,
                user_id=elena.id,
                role="member",
                last_read_message_id=m_elena_2.id,
            ),
        ]
    )

    # 6. Seed Sample Reactions
    session.add_all(
        [
            MessageReaction(message_id=m_liam_2.id, user_id=liam.id, emoji="👍"),
            MessageReaction(message_id=m_design_4.id, user_id=maya.id, emoji="❤️"),
            MessageReaction(message_id=m_eng_2.id, user_id=alex.id, emoji="🔥"),
            MessageReaction(message_id=m_hike_3.id, user_id=noah.id, emoji="🎉"),
        ]
    )

    await session.commit()
    return True
