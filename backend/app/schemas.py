from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class UserPublic(BaseModel):
    """Public representation of a Signal user returned to clients."""

    id: str
    phone_number: str
    username: str | None = None
    display_name: str
    about: str
    avatar_url: str | None = None
    avatar_color: str
    is_online: bool
    last_seen_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OtpRequest(BaseModel):
    """Payload for starting phone number or username registration/login."""

    identifier: str = Field(min_length=2, max_length=64)


class OtpRequestResponse(BaseModel):
    """Response confirming mocked OTP dispatch and whether the account is new."""

    identifier: str
    is_new_user: bool
    mock_otp_hint: str


class OtpVerifyRequest(BaseModel):
    """Payload for verifying the mocked 6-digit OTP."""

    identifier: str = Field(min_length=2, max_length=64)
    otp: str = Field(min_length=4, max_length=10)
    display_name: str | None = Field(default=None, max_length=120)


class DemoLoginRequest(BaseModel):
    """Payload for one-click sign-in as a seeded demo account."""

    user_id: str


class AuthSessionResponse(BaseModel):
    """Opaque session token paired with the authenticated user's profile."""

    access_token: str
    token_type: str = "bearer"
    user: UserPublic
    is_new_user: bool = False


class ProfileUpdateRequest(BaseModel):
    """Fields a user can update during onboarding or in Settings -> Profile."""

    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    about: str | None = Field(default=None, max_length=240)
    username: str | None = Field(default=None, max_length=64)
    avatar_url: str | None = Field(default=None, max_length=500000)
    avatar_color: str | None = Field(default=None, max_length=16)


class ContactCreateRequest(BaseModel):
    """Payload for adding an existing Signal user to contacts by phone or username."""

    identifier: str = Field(min_length=2, max_length=64)
    nickname: str | None = Field(default=None, max_length=120)


class ContactPublic(BaseModel):
    """Saved contact entry with the target user's public profile and presence."""

    id: str
    nickname: str | None = None
    created_at: datetime
    user: UserPublic


class UserSearchResult(BaseModel):
    """Registered Signal user returned by search, annotated with contact status."""

    user: UserPublic
    is_contact: bool


class DirectConversationRequest(BaseModel):
    """Payload for opening or creating a 1-on-1 conversation with a user."""

    user_id: str


class MessagePreview(BaseModel):
    """Compact preview of the latest message shown in the conversation list."""

    id: str
    sender_id: str | None = None
    sender_name: str | None = None
    type: str
    body: str
    status: str
    created_at: datetime


class ConversationSummary(BaseModel):
    """Conversation row rendered in the Signal left-hand Chats list."""

    id: str
    type: str
    title: str
    avatar_url: str | None = None
    avatar_color: str = "#3A76F0"
    is_online: bool = False
    last_seen_at: datetime | None = None
    other_user: UserPublic | None = None
    member_count: int = 1
    unread_count: int = 0
    disappearing_ttl: int | None = None
    last_message: MessagePreview | None = None
    updated_at: datetime


class ReactionPublic(BaseModel):
    """Emoji reaction on a message."""

    user_id: str
    user_name: str
    emoji: str


class ReplyPreview(BaseModel):
    """Compact quoted message preview embedded in a reply."""

    id: str
    sender_name: str | None = None
    body: str
    type: str


class MessagePublic(BaseModel):
    """Full message payload returned by message history and WebSocket events."""

    id: str
    conversation_id: str
    sender_id: str | None = None
    sender_name: str | None = None
    type: str
    body: str
    reply_to_id: str | None = None
    reply_to: ReplyPreview | None = None
    attachment_url: str | None = None
    status: str
    expires_at: datetime | None = None
    reactions: list[ReactionPublic] = Field(default_factory=list)
    created_at: datetime
    client_temp_id: str | None = None


class MessageListResponse(BaseModel):
    """Message history paired with the first unread message ID for divider rendering."""

    messages: list[MessagePublic]
    first_unread_message_id: str | None = None
    unread_count: int = 0


class SendMessageRequest(BaseModel):
    """Payload for sending a text or attachment message via REST."""

    body: str = Field(default="", max_length=4000)
    reply_to_id: str | None = None
    attachment_url: str | None = None
    message_type: Literal["text", "attachment"] = "text"
    client_temp_id: str | None = None


class ToggleReactionRequest(BaseModel):
    """Payload for adding, changing, or toggling off an emoji reaction."""

    emoji: str = Field(min_length=1, max_length=16)


class DisappearingTimerRequest(BaseModel):
    """Payload for configuring disappearing messages TTL in seconds (None = Off)."""

    ttl_seconds: int | None = Field(default=None, ge=5, le=604800)


class UploadResponse(BaseModel):
    """Metadata returned after uploading an image or file attachment."""

    url: str
    filename: str
    content_type: str


class MarkReadRequest(BaseModel):
    """Optional payload specifying the latest message read and whether to send a receipt."""

    last_message_id: str | None = None
    send_receipt: bool = True


class GroupMemberPublic(BaseModel):
    """Group member entry with role and presence details."""

    user: UserPublic
    role: str
    joined_at: datetime


class GroupDetailsResponse(BaseModel):
    """Full group metadata and member roster."""

    conversation: ConversationSummary
    members: list[GroupMemberPublic]


class CreateGroupRequest(BaseModel):
    """Payload for creating a new group conversation."""

    name: str = Field(min_length=1, max_length=120)
    member_ids: list[str] = Field(default_factory=list)


class UpdateGroupRequest(BaseModel):
    """Payload for updating group metadata (admin only)."""

    name: str = Field(min_length=1, max_length=120)


class AddGroupMembersRequest(BaseModel):
    """Payload for adding one or more users to a group (admin only)."""

    user_ids: list[str] = Field(min_length=1)


class UpdateMemberRoleRequest(BaseModel):
    """Payload for promoting or demoting a group member (admin only)."""

    role: Literal["admin", "member"]
