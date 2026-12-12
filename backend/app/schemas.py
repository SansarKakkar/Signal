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


class AuthTokenResponse(BaseModel):
    """JWT access token paired with the authenticated user's profile."""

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
