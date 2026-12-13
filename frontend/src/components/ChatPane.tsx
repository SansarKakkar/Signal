"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { SafetyNumberModal } from "@/components/SafetyNumberModal";
import {
  BackArrowIcon,
  EmojiSmileyIcon,
  FileAttachmentIcon,
  GroupAvatarIcon,
  HeartReactionIcon,
  MicrophoneIcon,
  MoreDotsIcon,
  NoteToSelfIcon,
  PhoneIcon,
  PlusIcon,
  ReplyArrowIcon,
  SearchIcon,
  SendArrowIcon,
  SendingClockIcon,
  StatusTickIcon,
  TimerIcon,
  VerifiedCheckIcon,
  VideoIcon,
} from "@/components/SignalIcons";
import { useSettings } from "@/context/SettingsContext";
import { resolveAttachmentUrl, uploadAttachment } from "@/lib/api";
import {
  formatDayLabel,
  formatMessageTime,
  formatPresence,
  isEmojiOnly,
} from "@/lib/time";
import type {
  ConversationSummary,
  MessageItem,
  ReactionItem,
  UploadResponse,
} from "@/types/chat";

interface ChatPaneProps {
  currentUserId: string;
  conversation: ConversationSummary;
  messages: MessageItem[];
  loading: boolean;
  firstUnreadMessageId: string | null;
  unreadDividerCount: number;
  typingUsers: string[];
  wsConnected: boolean;
  onSendMessage: (payload: {
    body: string;
    replyTo?: MessageItem | null;
    attachmentUrl?: string | null;
    messageType?: "text" | "attachment";
  }) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onDeleteMessage: (messageId: string, scope: "me" | "everyone") => void;
  onDeleteConversation: () => void;
  onSetDisappearingTimer: (ttlSeconds: number | null) => void;
  onTypingChange: (isTyping: boolean) => void;
  onOpenCallsPlaceholder: () => void;
  onToggleGroupInfo?: () => void;
  onBackMobile?: () => void;
}

const QUICK_EMOJIS = [
  "😄",
  "😂",
  "🤭",
  "❤️",
  "👍",
  "🔥",
  "🎉",
  "🙏",
  "😍",
  "😭",
  "🤔",
  "👋",
];

const REACTION_CHOICES = ["❤️", "👍", "😂", "😮", "😢", "🙏"];

const DISAPPEARING_OPTIONS: { label: string; seconds: number | null }[] = [
  { label: "Off", seconds: null },
  { label: "10 seconds", seconds: 10 },
  { label: "30 seconds", seconds: 30 },
  { label: "5 minutes", seconds: 300 },
  { label: "1 hour", seconds: 3600 },
  { label: "24 hours", seconds: 86400 },
];

function formatTtlShort(seconds: number | null): string {
  if (!seconds) return "";
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

function isImageAttachment(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(url.split("?")[0]);
}

function groupReactions(reactions: ReactionItem[], currentUserId: string) {
  const map = new Map<
    string,
    { emoji: string; count: number; mine: boolean; names: string[] }
  >();
  for (const r of reactions) {
    const entry = map.get(r.emoji) ?? {
      emoji: r.emoji,
      count: 0,
      mine: false,
      names: [],
    };
    entry.count += 1;
    if (r.user_id === currentUserId) entry.mine = true;
    entry.names.push(r.user_name);
    map.set(r.emoji, entry);
  }
  return Array.from(map.values());
}

function MessageStatusIndicator({ status }: { status: MessageItem["status"] }) {
  if (status === "sending") {
    return <SendingClockIcon className="h-3.5 w-3.5 opacity-75" />;
  }
  return <StatusTickIcon status={status} className="h-3.5 w-3.5" />;
}

export function ChatPane({
  currentUserId,
  conversation,
  messages,
  loading,
  firstUnreadMessageId,
  unreadDividerCount,
  typingUsers,
  wsConnected,
  onSendMessage,
  onToggleReaction,
  onDeleteMessage,
  onDeleteConversation,
  onSetDisappearingTimer,
  onTypingChange,
  onOpenCallsPlaceholder,
  onToggleGroupInfo,
  onBackMobile,
}: ChatPaneProps) {
  const [draft, setDraft] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showTimerMenu, setShowTimerMenu] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [confirmDeleteChat, setConfirmDeleteChat] = useState(false);
  const [actionMenuMsgId, setActionMenuMsgId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<MessageItem | null>(null);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(
    null
  );
  const [pendingUpload, setPendingUpload] = useState<UploadResponse | null>(
    null
  );
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { settings, toggleUserVerified } = useSettings();
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Reset per-chat overlays cleanly when switching conversations.
  useEffect(() => {
    setShowSearch(false);
    setChatSearch("");
    setShowEmojiPicker(false);
    setShowTimerMenu(false);
    setShowHeaderMenu(false);
    setConfirmDeleteChat(false);
    setActionMenuMsgId(null);
    setReplyingTo(null);
    setReactionPickerMsgId(null);
    setPendingUpload(null);
  }, [conversation.id]);

  // Escape closes inline pickers/reply bars.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowEmojiPicker(false);
        setShowTimerMenu(false);
        setShowHeaderMenu(false);
        setConfirmDeleteChat(false);
        setActionMenuMsgId(null);
        setReactionPickerMsgId(null);
        setReplyingTo(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Tick every second only when disappearing messages exist in this thread.
  const hasExpiringMessages = messages.some((m) => Boolean(m.expires_at));
  useEffect(() => {
    if (!hasExpiringMessages) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasExpiringMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.id, messages.length, typingUsers.length]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const visibleMessages = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return messages.filter((m) => {
      if (m.expires_at && new Date(m.expires_at).getTime() <= nowMs) {
        return false;
      }
      if (q && !m.body.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [messages, chatSearch, nowMs]);

  function handleInputChange(value: string) {
    setDraft(value);
    const hasText = value.trim().length > 0;
    if (hasText && !isTypingRef.current) {
      isTypingRef.current = true;
      onTypingChange(true);
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

    if (!hasText) {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        onTypingChange(false);
      }
      return;
    }

    typingTimerRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        onTypingChange(false);
      }
    }, 1800);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadAttachment(file);
      setPendingUpload(uploaded);
      composerInputRef.current?.focus();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned && !pendingUpload) return;

    onSendMessage({
      body: cleaned || pendingUpload?.filename || "",
      replyTo: replyingTo,
      attachmentUrl: pendingUpload?.url ?? null,
      messageType: pendingUpload ? "attachment" : "text",
    });

    setDraft("");
    setReplyingTo(null);
    setPendingUpload(null);
    setShowEmojiPicker(false);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange(false);
    }
  }

  const subtitle =
    typingUsers.length > 0
      ? `${typingUsers.join(", ")} typing...`
      : conversation.type === "direct"
        ? formatPresence(conversation.is_online, conversation.last_seen_at)
        : conversation.type === "group"
          ? `${conversation.member_count} members`
          : "Personal notes";

  return (
    <div className="flex flex-1 flex-col bg-[var(--bg-chat)] min-w-0 relative">
      {/* Top Chat Header */}
      <header className="flex h-[58px] shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-3 md:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              title="Back to chats"
              className="flex md:hidden h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              <BackArrowIcon className="h-5 w-5" />
            </button>
          )}

          <div
            onClick={
              conversation.type === "group" ? onToggleGroupInfo : undefined
            }
            className={`flex items-center gap-3 min-w-0 ${
              conversation.type === "group" ? "cursor-pointer" : ""
            }`}
          >
            {conversation.type === "note_to_self" ? (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E3E5EA] text-[#1b1b1f]">
                <NoteToSelfIcon className="h-4 w-4" />
              </div>
            ) : conversation.type === "group" ? (
              conversation.avatar_url ? (
                <Avatar
                  name={conversation.title}
                  color={conversation.avatar_color}
                  imageUrl={conversation.avatar_url}
                  size="sm"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
                  <GroupAvatarIcon className="h-4 w-4" />
                </div>
              )
            ) : (
              <Avatar
                name={conversation.title}
                color={conversation.avatar_color}
                imageUrl={conversation.avatar_url}
                size="sm"
                online={conversation.is_online}
              />
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-[15px] font-semibold">
                  {conversation.title}
                </h3>
                {conversation.type === "note_to_self" && (
                  <VerifiedCheckIcon className="h-3.5 w-3.5 text-[var(--signal-blue)]" />
                )}
                {!wsConnected && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-600">
                    Reconnecting
                  </span>
                )}
              </div>
              <p
                className={`truncate text-[11px] ${
                  typingUsers.length > 0
                    ? "font-medium text-[var(--signal-blue)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="relative flex items-center gap-1 text-[var(--text-secondary)]">
          {/* Disappearing Messages Timer */}
          <button
            type="button"
            onClick={() => setShowTimerMenu((prev) => !prev)}
            title="Disappearing messages timer"
            className={`flex h-8 items-center gap-1 rounded-lg px-2 cursor-pointer ${
              conversation.disappearing_ttl
                ? "bg-[var(--signal-blue)]/10 text-[var(--signal-blue)]"
                : "hover:bg-[var(--bg-hover)]"
            }`}
          >
            <TimerIcon className="h-4 w-4" />
            {conversation.disappearing_ttl && (
              <span className="text-[11px] font-semibold">
                {formatTtlShort(conversation.disappearing_ttl)}
              </span>
            )}
          </button>

          {showTimerMenu && (
            <div
              onMouseLeave={() => setShowTimerMenu(false)}
              className="absolute right-10 top-10 z-30 w-44 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] py-1.5 shadow-lg text-xs"
            >
              <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Disappearing Messages
              </div>
              {DISAPPEARING_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    setShowTimerMenu(false);
                    onSetDisappearingTimer(opt.seconds);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer ${
                    conversation.disappearing_ttl === opt.seconds
                      ? "font-semibold text-[var(--signal-blue)]"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {conversation.disappearing_ttl === opt.seconds && (
                    <span>✓</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {conversation.type === "direct" && (
            <>
              <button
                type="button"
                onClick={onOpenCallsPlaceholder}
                title="Video call (Coming soon)"
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <VideoIcon className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={onOpenCallsPlaceholder}
                title="Voice call (Coming soon)"
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <PhoneIcon className="h-[17px] w-[17px]" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowSearch((prev) => !prev)}
            title="Search in conversation"
            className={`flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
              showSearch
                ? "bg-[var(--bg-active-chat)] text-[var(--text-primary)]"
                : "hover:bg-[var(--bg-hover)]"
            }`}
          >
            <SearchIcon className="h-[17px] w-[17px]" />
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmDeleteChat(false);
              setShowHeaderMenu((prev) => !prev);
            }}
            title="Conversation options"
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <MoreDotsIcon className="h-[18px] w-[18px]" />
          </button>

          {showHeaderMenu && (
            <div
              onMouseLeave={() => {
                setShowHeaderMenu(false);
                setConfirmDeleteChat(false);
              }}
              className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] py-1.5 shadow-lg text-xs"
            >
              {conversation.type === "group" && onToggleGroupInfo && (
                <button
                  type="button"
                  onClick={() => {
                    setShowHeaderMenu(false);
                    onToggleGroupInfo();
                  }}
                  className="w-full px-3.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Group details &amp; members
                </button>
              )}
              {conversation.other_user && (
                <button
                  type="button"
                  onClick={() => {
                    setShowHeaderMenu(false);
                    setShowSafetyModal(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  View safety number
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowHeaderMenu(false);
                  setShowSearch(true);
                }}
                className="w-full px-3.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Search messages
              </button>
              <div className="my-1 border-t border-[var(--border-hairline)]" />
              {!confirmDeleteChat ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteChat(true)}
                  className="w-full px-3.5 py-2 text-left font-medium text-red-600 hover:bg-red-500/10 cursor-pointer"
                >
                  {conversation.type === "note_to_self"
                    ? "Clear Note to Self"
                    : conversation.type === "group"
                      ? "Leave & delete group"
                      : "Delete chat"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowHeaderMenu(false);
                    setConfirmDeleteChat(false);
                    onDeleteConversation();
                  }}
                  className="w-full bg-red-600 px-3.5 py-2 text-left font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  Confirm{" "}
                  {conversation.type === "note_to_self"
                    ? "clear notes"
                    : conversation.type === "group"
                      ? "leave group"
                      : "delete chat"}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* In-Chat Search Bar */}
      {showSearch && (
        <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-5 py-2">
          <SearchIcon className="h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
            placeholder="Search messages in this chat..."
            autoFocus
            className="flex-1 bg-transparent text-xs outline-none text-[var(--text-primary)]"
          />
          {chatSearch && (
            <span className="text-[11px] text-[var(--text-secondary)]">
              {visibleMessages.length} found
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setChatSearch("");
              setShowSearch(false);
            }}
            className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Done
          </button>
        </div>
      )}

      {/* Subtle Toast Banner */}
      {toast && (
        <div className="pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#1b1b1f]/90 px-4 py-1.5 text-xs text-white shadow-md">
          {toast}
        </div>
      )}

      {/* Scrollable Message Stream */}
      <div className="flex-1 overflow-y-auto px-4 md:px-5 py-5">
        {/* Signal Center Identity Card */}
        {!chatSearch.trim() && (
          <div className="mx-auto mb-6 flex w-full max-w-[265px] flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] px-6 py-5 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            {conversation.type === "note_to_self" ? (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E3E5EA] text-[#1b1b1f]">
                <NoteToSelfIcon className="h-7 w-7" />
              </div>
            ) : conversation.type === "group" ? (
              conversation.avatar_url ? (
                <Avatar
                  name={conversation.title}
                  color={conversation.avatar_color}
                  imageUrl={conversation.avatar_url}
                  size="xl"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
                  <GroupAvatarIcon className="h-7 w-7" />
                </div>
              )
            ) : (
              <Avatar
                name={conversation.title}
                color={conversation.avatar_color}
                imageUrl={conversation.avatar_url}
                size="xl"
                online={conversation.is_online}
              />
            )}

            <div className="mt-3 flex items-center gap-1 text-[17px] font-semibold">
              <span>{conversation.title}</span>
              <span className="text-[var(--text-secondary)]">›</span>
            </div>

            {conversation.other_user && (
              <>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {conversation.other_user.phone_number}
                </p>
                <button
                  type="button"
                  onClick={() => setShowSafetyModal(true)}
                  className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {settings.verifiedUserIds.includes(
                    conversation.other_user.id
                  ) ? (
                    <span className="text-emerald-600">
                      Safety number verified ✓
                    </span>
                  ) : (
                    <span>Name not verified · View safety number</span>
                  )}
                </button>
              </>
            )}

            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              {conversation.type === "group"
                ? conversation.member_count <= 1
                  ? "No other group members yet"
                  : `${conversation.member_count} group members`
                : conversation.type === "note_to_self"
                  ? "Private notes synced to your account"
                  : "End-to-end encrypted (simulated)"}
            </p>
            {conversation.type === "group" && onToggleGroupInfo && (
              <button
                type="button"
                onClick={onToggleGroupInfo}
                className="mt-2.5 text-xs font-medium text-[var(--signal-blue)] hover:underline cursor-pointer"
              >
                View members &amp; group info
              </button>
            )}
          </div>
        )}

        {showSafetyModal && conversation.other_user && (
          <SafetyNumberModal
            currentUserId={currentUserId}
            otherUser={conversation.other_user}
            isVerified={settings.verifiedUserIds.includes(
              conversation.other_user.id
            )}
            onToggleVerified={() =>
              toggleUserVerified(conversation.other_user!.id)
            }
            onClose={() => setShowSafetyModal(false)}
          />
        )}

        {loading ? (
          <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
            Loading messages...
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleMessages.map((msg, index) => {
              const prevMsg = visibleMessages[index - 1];
              const dayLabel = formatDayLabel(msg.created_at);
              const prevDayLabel = prevMsg
                ? formatDayLabel(prevMsg.created_at)
                : null;
              const showDayDivider = dayLabel !== prevDayLabel;
              const showUnreadDivider =
                firstUnreadMessageId === msg.id && unreadDividerCount > 0;

              const isOutgoing = msg.sender_id === currentUserId;
              const emojiOnly =
                msg.type === "text" &&
                !msg.reply_to &&
                !msg.attachment_url &&
                isEmojiOnly(msg.body);
              const groupedReactions = groupReactions(
                msg.reactions ?? [],
                currentUserId
              );
              const attachmentHref = msg.attachment_url
                ? resolveAttachmentUrl(msg.attachment_url)
                : null;

              return (
                <div key={msg.id}>
                  {/* Date Divider */}
                  {showDayDivider && (
                    <div className="my-4 flex justify-center">
                      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                        {dayLabel}
                      </span>
                    </div>
                  )}

                  {/* Unread Messages Divider */}
                  {showUnreadDivider && (
                    <div className="my-4 flex items-center gap-3">
                      <div className="h-px flex-1 bg-[var(--border-hairline)]" />
                      <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                        {unreadDividerCount} Unread{" "}
                        {unreadDividerCount === 1 ? "Message" : "Messages"}
                      </span>
                      <div className="h-px flex-1 bg-[var(--border-hairline)]" />
                    </div>
                  )}

                  {/* System Notice */}
                  {msg.type === "system" ? (
                    <div className="my-2 flex justify-center">
                      <span className="rounded-full px-3 py-1 text-[11px] text-[var(--text-secondary)]">
                        {msg.body}
                      </span>
                    </div>
                  ) : msg.type === "deleted" ? (
                    <div
                      className={`flex ${
                        isOutgoing ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div className="group relative flex items-center gap-2">
                        <div className="rounded-[18px] border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] px-3.5 py-2 text-[13px] italic text-[var(--text-secondary)]">
                          <span>
                            {isOutgoing
                              ? "You deleted this message"
                              : "This message was deleted"}
                          </span>
                          <span className="ml-2 text-[10px] not-italic opacity-75">
                            {formatMessageTime(msg.created_at)}
                          </span>
                        </div>
                        {!msg.id.startsWith("temp-") && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id, "me")}
                            title="Delete for me"
                            className="opacity-0 group-hover:opacity-100 rounded-full px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`group relative flex flex-col ${
                        isOutgoing ? "items-end" : "items-start"
                      }`}
                    >
                      {/* Inline Reaction Picker Popover */}
                      {reactionPickerMsgId === msg.id && (
                        <div
                          className={`mb-1 flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-chat)] px-2 py-1 shadow-lg z-20 ${
                            isOutgoing ? "self-end" : "self-start"
                          }`}
                        >
                          {REACTION_CHOICES.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                setReactionPickerMsgId(null);
                                onToggleReaction(msg.id, emoji);
                              }}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-base hover:bg-[var(--bg-hover)] transition hover:scale-110 cursor-pointer"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}

                      <div
                        className={`flex items-end gap-2 max-w-full ${
                          isOutgoing ? "flex-row" : "flex-row-reverse"
                        }`}
                      >
                        {/* Hover Actions */}
                        <div className="relative opacity-0 group-hover:opacity-100 flex items-center gap-0.5 text-[var(--text-secondary)] transition shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setReactionPickerMsgId((prev) =>
                                prev === msg.id ? null : msg.id
                              )
                            }
                            title="React"
                            className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <HeartReactionIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingTo(msg);
                              composerInputRef.current?.focus();
                            }}
                            title="Reply"
                            className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <ReplyArrowIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActionMenuMsgId((prev) =>
                                prev === msg.id ? null : msg.id
                              )
                            }
                            title="Message options"
                            className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <MoreDotsIcon className="h-3.5 w-3.5" />
                          </button>

                          {actionMenuMsgId === msg.id && (
                            <div
                              onMouseLeave={() => setActionMenuMsgId(null)}
                              className={`absolute bottom-7 z-30 w-40 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] py-1 shadow-lg text-xs ${
                                isOutgoing ? "right-0" : "left-0"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(msg.body);
                                  setActionMenuMsgId(null);
                                  setToast("Copied message");
                                }}
                                className="w-full px-3 py-1.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                              >
                                Copy message
                              </button>
                              {!msg.id.startsWith("temp-") && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuMsgId(null);
                                    onDeleteMessage(msg.id, "me");
                                  }}
                                  className="w-full px-3 py-1.5 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                                >
                                  Delete for me
                                </button>
                              )}
                              {isOutgoing && !msg.id.startsWith("temp-") && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuMsgId(null);
                                    onDeleteMessage(msg.id, "everyone");
                                  }}
                                  className="w-full px-3 py-1.5 text-left font-medium text-red-600 hover:bg-red-500/10 cursor-pointer"
                                >
                                  Delete for everyone
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {emojiOnly ? (
                          <div
                            className={`flex flex-col ${
                              isOutgoing ? "items-end" : "items-start"
                            }`}
                          >
                            {!isOutgoing &&
                              conversation.type === "group" &&
                              msg.sender_name && (
                                <span className="mb-0.5 text-[11px] font-semibold text-[var(--signal-blue)]">
                                  {msg.sender_name}
                                </span>
                              )}
                            <span className="text-[36px] leading-tight select-text">
                              {msg.body}
                            </span>
                            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                              <span>{formatMessageTime(msg.created_at)}</span>
                              {isOutgoing && (
                                <MessageStatusIndicator status={msg.status} />
                              )}
                            </div>
                          </div>
                        ) : (
                          <div
                            className={`max-w-[78vw] sm:max-w-[420px] rounded-[18px] px-3.5 py-2 ${
                              isOutgoing
                                ? "bg-[var(--bubble-outgoing)] text-white shadow-xs"
                                : "bg-[var(--bubble-incoming)] text-[var(--text-primary)]"
                            }`}
                          >
                            {!isOutgoing &&
                              conversation.type === "group" &&
                              msg.sender_name && (
                                <div className="mb-0.5 text-[11px] font-semibold text-[var(--signal-blue)]">
                                  {msg.sender_name}
                                </div>
                              )}

                            {/* Quoted Reply Preview */}
                            {msg.reply_to && (
                              <div
                                className={`mb-1.5 rounded-xl border-l-2 px-2.5 py-1.5 text-xs ${
                                  isOutgoing
                                    ? "border-white/70 bg-white/15 text-white/95"
                                    : "border-[var(--signal-blue)] bg-black/5 dark:bg-white/5"
                                }`}
                              >
                                <div className="font-semibold text-[11px]">
                                  {msg.reply_to.sender_name || "Signal User"}
                                </div>
                                <div className="truncate opacity-85">
                                  {msg.reply_to.body}
                                </div>
                              </div>
                            )}

                            {/* Attachment Preview */}
                            {attachmentHref && (
                              <div className="mb-1.5">
                                {isImageAttachment(attachmentHref) ? (
                                  <a
                                    href={attachmentHref}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <img
                                      src={attachmentHref}
                                      alt={msg.body || "Image attachment"}
                                      className="max-h-60 rounded-xl object-cover"
                                    />
                                  </a>
                                ) : (
                                  <a
                                    href={attachmentHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                                      isOutgoing
                                        ? "bg-white/15 text-white hover:bg-white/25"
                                        : "bg-black/5 dark:bg-white/10 hover:opacity-85"
                                    }`}
                                  >
                                    <FileAttachmentIcon className="h-4 w-4 shrink-0" />
                                    <span className="truncate">
                                      {msg.body || "Download attachment"}
                                    </span>
                                  </a>
                                )}
                              </div>
                            )}

                            {/* Message Body + Timestamp */}
                            {(!attachmentHref ||
                              (msg.body &&
                                isImageAttachment(attachmentHref))) && (
                              <p className="whitespace-pre-wrap break-words text-[14px] leading-snug">
                                {msg.body}
                              </p>
                            )}

                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                                isOutgoing
                                  ? "text-white/80"
                                  : "text-[var(--text-secondary)]"
                              }`}
                            >
                              {msg.expires_at && (
                                <TimerIcon className="h-3 w-3 opacity-80" />
                              )}
                              <span>{formatMessageTime(msg.created_at)}</span>
                              {isOutgoing && (
                                <MessageStatusIndicator status={msg.status} />
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Reaction Pills */}
                      {groupedReactions.length > 0 && (
                        <div
                          className={`mt-1 flex flex-wrap gap-1 ${
                            isOutgoing ? "justify-end" : "justify-start"
                          }`}
                        >
                          {groupedReactions.map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              title={r.names.join(", ")}
                              onClick={() => onToggleReaction(msg.id, r.emoji)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition cursor-pointer ${
                                r.mine
                                  ? "border-[var(--signal-blue)] bg-[var(--signal-blue)]/10 text-[var(--text-primary)]"
                                  : "border-[var(--border-hairline)] bg-[var(--bg-surface-card)] text-[var(--text-primary)]"
                              }`}
                            >
                              <span>{r.emoji}</span>
                              {r.count > 1 && (
                                <span className="text-[11px] font-medium">
                                  {r.count}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Live Typing Indicator Bubble */}
            {typingUsers.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                <div className="inline-flex items-center gap-1 rounded-[18px] bg-[var(--bubble-incoming)] px-3.5 py-2.5">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-secondary)] [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-secondary)] [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--text-secondary)]" />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Bottom Signal Pill Composer + Reply/Attachment Strips */}
      <div className="relative shrink-0 px-4 pb-3 pt-1 space-y-2">
        {replyingTo && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] px-3.5 py-2 text-xs">
            <div className="min-w-0 border-l-2 border-[var(--signal-blue)] pl-2.5">
              <div className="font-semibold text-[var(--signal-blue)]">
                Replying to{" "}
                {replyingTo.sender_id === currentUserId
                  ? "yourself"
                  : replyingTo.sender_name || "Signal User"}
              </div>
              <div className="truncate text-[var(--text-secondary)]">
                {replyingTo.body || "Attachment"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {pendingUpload && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] px-3.5 py-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {isImageAttachment(pendingUpload.url) ? (
                <img
                  src={resolveAttachmentUrl(pendingUpload.url)}
                  alt={pendingUpload.filename}
                  className="h-10 w-10 rounded-lg object-cover"
                />
              ) : (
                <FileAttachmentIcon className="h-5 w-5 text-[var(--signal-blue)] shrink-0" />
              )}
              <span className="truncate font-medium">
                {pendingUpload.filename}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPendingUpload(null)}
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {showEmojiPicker && (
          <div className="absolute bottom-14 left-4 z-30 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] p-2.5 shadow-lg max-w-[260px]">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  handleInputChange(`${draft}${emoji}`);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          className="hidden"
        />

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-full bg-[var(--bg-input)] px-3 py-1.5 border border-transparent focus-within:border-[var(--border-hairline)]"
        >
          <button
            type="button"
            onClick={() => setShowEmojiPicker((prev) => !prev)}
            title="Emoji"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <EmojiSmileyIcon className="h-5 w-5" />
          </button>

          <input
            ref={composerInputRef}
            type="text"
            value={draft}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder={
              pendingUpload ? "Add a caption..." : "Message"
            }
            className="flex-1 bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none"
          />

          {draft.trim() || pendingUpload ? (
            <button
              type="submit"
              disabled={uploading}
              title="Send message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--signal-blue)] text-white transition hover:bg-[var(--signal-blue-hover)] cursor-pointer"
            >
              <SendArrowIcon className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center gap-0.5 text-[var(--text-secondary)]">
              <button
                type="button"
                onClick={() => setToast("Voice messages coming soon")}
                title="Voice message (Coming soon)"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <MicrophoneIcon className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                title="Attach image or file"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                {uploading ? (
                  <span className="text-[10px]">...</span>
                ) : (
                  <PlusIcon className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
