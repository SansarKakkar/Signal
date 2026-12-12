import type { User } from "@/types/auth";

export interface Contact {
  id: string;
  nickname: string | null;
  created_at: string;
  user: User;
}

export interface UserSearchResult {
  user: User;
  is_contact: boolean;
}

export interface MessagePreview {
  id: string;
  sender_id: string | null;
  sender_name: string | null;
  type: "text" | "system" | "attachment";
  body: string;
  status: "sent" | "delivered" | "read";
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  type: "direct" | "group" | "note_to_self";
  title: string;
  avatar_url: string | null;
  avatar_color: string;
  is_online: boolean;
  last_seen_at: string | null;
  other_user: User | null;
  member_count: number;
  unread_count: number;
  last_message: MessagePreview | null;
  updated_at: string;
}
