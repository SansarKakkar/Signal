from datetime import datetime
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
    last_message: MessagePreview | None = None
    updated_at: datetime
