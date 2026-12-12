export interface User {
  id: string;
  phone_number: string;
  username: string | null;
  display_name: string;
  about: string;
  avatar_url: string | null;
  avatar_color: string;
  is_online: boolean;
  last_seen_at: string;
}

export interface OtpRequestResponse {
  identifier: string;
  is_new_user: boolean;
  mock_otp_hint: string;
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: string;
  user: User;
  is_new_user: boolean;
}

export interface ProfileUpdatePayload {
  display_name?: string;
  about?: string;
  username?: string;
  avatar_url?: string | null;
  avatar_color?: string;
}
