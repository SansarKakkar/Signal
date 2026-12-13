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

export type MessageStatus = "sending" | "sent" | "delivered" | "read";

export interface MessagePreview {
  id: string;
  sender_id: string | null;
  sender_name: string | null;
  type: "text" | "system" | "attachment" | "deleted";
  body: string;
  status: MessageStatus;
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
  disappearing_ttl: number | null;
  last_message: MessagePreview | null;
  updated_at: string;
}

export interface ReactionItem {
  user_id: string;
  user_name: string;
  emoji: string;
}

export interface ReplyPreview {
  id: string;
  sender_name: string | null;
  body: string;
  type: string;
}

export interface MessageItem {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  sender_name: string | null;
  type: "text" | "system" | "attachment" | "deleted";
  body: string;
  reply_to_id: string | null;
  reply_to: ReplyPreview | null;
  attachment_url: string | null;
  status: MessageStatus;
  expires_at: string | null;
  reactions: ReactionItem[];
  created_at: string;
  client_temp_id?: string | null;
}

export interface MessageListResponse {
  messages: MessageItem[];
  first_unread_message_id: string | null;
  unread_count: number;
}

export interface UploadResponse {
  url: string;
  filename: string;
  content_type: string;
}

export type WsServerEvent =
  | {
      type: "message.new";
      conversation_id: string;
      message: MessageItem;
    }
  | {
      type: "message.delivered";
      conversation_id: string;
      message_id: string;
    }
  | {
      type: "message.read";
      conversation_id: string;
      reader_id: string;
      last_read_message_id: string;
    }
  | {
      type: "message.reaction";
      conversation_id: string;
      message_id: string;
      reactions: ReactionItem[];
    }
  | {
      type: "message.deleted";
      scope?: "me" | "everyone";
      conversation_id: string;
      message_id: string;
      message?: MessageItem;
    }
  | {
      type: "conversation.deleted";
      conversation_id: string;
    }
  | {
      type: "typing.start" | "typing.stop";
      conversation_id: string;
      user_id: string;
      display_name: string;
    }
  | {
      type: "presence.update";
      user_id: string;
      is_online: boolean;
      last_seen_at: string;
    }
  | {
      type: "group.updated";
      conversation_id: string;
    }
  | {
      type: "conversation.disappearing";
      conversation_id: string;
      disappearing_ttl: number | null;
    };

export interface GroupMember {
  user: User;
  role: "admin" | "member";
  joined_at: string;
}

export interface GroupDetailsResponse {
  conversation: ConversationSummary;
  members: GroupMember[];
}
