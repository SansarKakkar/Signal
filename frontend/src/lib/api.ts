import type {
  AuthSessionResponse,
  OtpRequestResponse,
  ProfileUpdatePayload,
  User,
} from "@/types/auth";
import type {
  Contact,
  ConversationSummary,
  GroupDetailsResponse,
  MessageItem,
  MessageListResponse,
  ReactionItem,
  UploadResponse,
  UserSearchResult,
} from "@/types/chat";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8001"
).replace(/\/+$/, "");

export const TOKEN_STORAGE_KEY = "signal_session_token";

export interface HealthResponse {
  status: string;
  service: string;
}

export interface SeedSummaryResponse {
  users: number;
  contacts: number;
  conversations: number;
  messages: number;
}

/**
 * Typed wrapper around fetch that attaches the stored Bearer session token from localStorage.
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  explicitToken?: string | null
): Promise<T> {
  const token =
    explicitToken !== undefined
      ? explicitToken
      : typeof window !== "undefined"
        ? localStorage.getItem(TOKEN_STORAGE_KEY)
        : null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `API request failed (${response.status})`;
    try {
      const data = (await response.json()) as { detail?: string };
      if (data.detail) message = data.detail;
    } catch {
      const text = await response.text();
      if (text) message = text;
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export const getHealth = () => apiFetch<HealthResponse>("/api/health");
export const getSeedSummary = () =>
  apiFetch<SeedSummaryResponse>("/api/debug/seed-summary");

// Auth endpoints
export const requestOtp = (identifier: string) =>
  apiFetch<OtpRequestResponse>("/api/auth/request-otp", {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });

export const verifyOtp = (
  identifier: string,
  otp: string,
  displayName?: string
) =>
  apiFetch<AuthSessionResponse>("/api/auth/verify-otp", {
    method: "POST",
    body: JSON.stringify({
      identifier,
      otp,
      display_name: displayName || undefined,
    }),
  });

export const getDemoUsers = () => apiFetch<User[]>("/api/auth/demo-users");

export const demoLogin = (userId: string) =>
  apiFetch<AuthSessionResponse>("/api/auth/demo-login", {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });

export const getMe = (token?: string) =>
  apiFetch<User>("/api/auth/me", {}, token);

export const updateProfile = (
  payload: ProfileUpdatePayload,
  explicitToken?: string
) =>
  apiFetch<User>(
    "/api/auth/profile",
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
    explicitToken
  );

export const logoutApi = () =>
  apiFetch<{ status: string }>("/api/auth/logout", {
    method: "POST",
  });

// Contacts & User Search endpoints
export const getContacts = () => apiFetch<Contact[]>("/api/contacts");

export const addContact = (identifier: string, nickname?: string) =>
  apiFetch<Contact>("/api/contacts", {
    method: "POST",
    body: JSON.stringify({
      identifier,
      nickname: nickname || undefined,
    }),
  });

export const deleteContact = (contactId: string) =>
  apiFetch<{ status: string }>(`/api/contacts/${contactId}`, {
    method: "DELETE",
  });

export const searchUsers = (q = "") =>
  apiFetch<UserSearchResult[]>(
    `/api/users/search?q=${encodeURIComponent(q)}`
  );

// Conversations endpoints
export const getConversations = (q = "", unreadOnly = false) => {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (unreadOnly) params.set("unread_only", "true");
  const qs = params.toString();
  return apiFetch<ConversationSummary[]>(
    `/api/conversations${qs ? `?${qs}` : ""}`
  );
};

export const openDirectConversation = (userId: string) =>
  apiFetch<ConversationSummary>("/api/conversations/direct", {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });

// Messages & WebSocket helpers
export const getMessages = (conversationId: string) =>
  apiFetch<MessageListResponse>(`/api/conversations/${conversationId}/messages`);

export const sendMessageRest = (
  conversationId: string,
  payload: {
    body: string;
    replyToId?: string | null;
    attachmentUrl?: string | null;
    messageType?: "text" | "attachment";
    clientTempId?: string;
  }
) =>
  apiFetch<MessageItem>(`/api/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({
      body: payload.body,
      reply_to_id: payload.replyToId || undefined,
      attachment_url: payload.attachmentUrl || undefined,
      message_type: payload.messageType || "text",
      client_temp_id: payload.clientTempId || undefined,
    }),
  });

export const toggleReaction = (messageId: string, emoji: string) =>
  apiFetch<ReactionItem[]>(`/api/messages/${messageId}/reactions`, {
    method: "POST",
    body: JSON.stringify({ emoji }),
  });

export const deleteMessage = (
  messageId: string,
  scope: "me" | "everyone" = "everyone"
) =>
  apiFetch<{ status: string; message_id: string }>(
    `/api/messages/${messageId}?scope=${scope}`,
    {
      method: "DELETE",
    }
  );

export const deleteConversation = (conversationId: string) =>
  apiFetch<{ status: string }>(`/api/conversations/${conversationId}`, {
    method: "DELETE",
  });

export const setDisappearingTimer = (
  conversationId: string,
  ttlSeconds: number | null
) =>
  apiFetch<ConversationSummary>(
    `/api/conversations/${conversationId}/disappearing`,
    {
      method: "PATCH",
      body: JSON.stringify({ ttl_seconds: ttlSeconds }),
    }
  );

export async function uploadAttachment(file: File): Promise<UploadResponse> {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem(TOKEN_STORAGE_KEY)
      : null;
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/api/uploads`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Upload failed (${response.status})`);
  }
  return response.json() as Promise<UploadResponse>;
}

export function resolveAttachmentUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url}`;
}

export const markConversationRead = (
  conversationId: string,
  lastMessageId?: string,
  sendReceipt = true
) =>
  apiFetch<{ status: string; last_read_message_id: string | null }>(
    `/api/conversations/${conversationId}/read`,
    {
      method: "POST",
      body: JSON.stringify({
        last_message_id: lastMessageId || undefined,
        send_receipt: sendReceipt,
      }),
    }
  );

export function getWebSocketUrl(token: string): string {
  const wsBase = API_BASE_URL.replace(/^http/i, "ws");
  return `${wsBase}/ws?token=${encodeURIComponent(token)}`;
}

// Group endpoints
export const createGroup = (name: string, memberIds: string[]) =>
  apiFetch<ConversationSummary>("/api/conversations/group", {
    method: "POST",
    body: JSON.stringify({ name, member_ids: memberIds }),
  });

export const getGroupDetails = (conversationId: string) =>
  apiFetch<GroupDetailsResponse>(`/api/conversations/${conversationId}/details`);

export const renameGroup = (conversationId: string, name: string) =>
  apiFetch<ConversationSummary>(`/api/conversations/${conversationId}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });

export const addGroupMembers = (conversationId: string, userIds: string[]) =>
  apiFetch<GroupDetailsResponse>(
    `/api/conversations/${conversationId}/members`,
    {
      method: "POST",
      body: JSON.stringify({ user_ids: userIds }),
    }
  );

export const updateGroupMemberRole = (
  conversationId: string,
  userId: string,
  role: "admin" | "member"
) =>
  apiFetch<GroupDetailsResponse>(
    `/api/conversations/${conversationId}/members/${userId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }
  );

export const removeGroupMember = (conversationId: string, userId: string) =>
  apiFetch<{ status: string }>(
    `/api/conversations/${conversationId}/members/${userId}`,
    {
      method: "DELETE",
    }
  );
