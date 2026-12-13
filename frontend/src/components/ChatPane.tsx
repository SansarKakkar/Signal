"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { SafetyNumberModal } from "@/components/SafetyNumberModal";
import {
  EmojiSmileyIcon,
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
  VerifiedCheckIcon,
  VideoIcon,
} from "@/components/SignalIcons";
import { useSettings } from "@/context/SettingsContext";
import {
  formatDayLabel,
  formatMessageTime,
  formatPresence,
  isEmojiOnly,
} from "@/lib/time";
import type { ConversationSummary, MessageItem } from "@/types/chat";

interface ChatPaneProps {
  currentUserId: string;
  conversation: ConversationSummary;
  messages: MessageItem[];
  loading: boolean;
  firstUnreadMessageId: string | null;
  unreadDividerCount: number;
  typingUsers: string[];
  wsConnected: boolean;
  onSendMessage: (body: string) => void;
  onTypingChange: (isTyping: boolean) => void;
  onOpenCallsPlaceholder: () => void;
  onToggleGroupInfo?: () => void;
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
  onTypingChange,
  onOpenCallsPlaceholder,
  onToggleGroupInfo,
}: ChatPaneProps) {
  const [draft, setDraft] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { settings, toggleUserVerified } = useSettings();

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Reset search and scroll cleanly when switching conversations.
  useEffect(() => {
    setShowSearch(false);
    setChatSearch("");
    setShowEmojiPicker(false);
  }, [conversation.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.id, messages.length, typingUsers.length]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const filteredMessages = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.body.toLowerCase().includes(q));
  }, [messages, chatSearch]);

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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(cleaned);
    setDraft("");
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
      <header className="flex h-[58px] shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-5">
        <div
          onClick={
            conversation.type === "group" ? onToggleGroupInfo : undefined
          }
          className={`flex items-center gap-3 min-w-0 ${
            conversation.type === "group" ? "cursor-pointer" : ""
          }`}
        >
          {conversation.type === "note_to_self" ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E3E5EA]">
              <NoteToSelfIcon className="h-4 w-4" />
            </div>
          ) : conversation.type === "group" ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
              <GroupAvatarIcon className="h-4 w-4" />
            </div>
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
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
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

        <div className="flex items-center gap-1 text-[var(--text-secondary)]">
          {conversation.type === "direct" && (
            <>
              <button
                type="button"
                onClick={onOpenCallsPlaceholder}
                title="Video call (Coming soon)"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <VideoIcon className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={onOpenCallsPlaceholder}
                title="Voice call (Coming soon)"
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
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
              if (conversation.type === "group" && onToggleGroupInfo) {
                onToggleGroupInfo();
              } else {
                setToast("Conversation settings arrive in Features 6–7.");
              }
            }}
            title={
              conversation.type === "group"
                ? "Group details & members"
                : "Conversation details"
            }
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <MoreDotsIcon className="h-[18px] w-[18px]" />
          </button>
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
              {filteredMessages.length} found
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
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {/* Signal Center Identity Card */}
        {!chatSearch.trim() && (
          <div className="mx-auto mb-6 flex w-full max-w-[265px] flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] px-6 py-5 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            {conversation.type === "note_to_self" ? (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E3E5EA]">
                <NoteToSelfIcon className="h-7 w-7" />
              </div>
            ) : conversation.type === "group" ? (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
                <GroupAvatarIcon className="h-7 w-7" />
              </div>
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
                  {settings.verifiedUserIds.includes(conversation.other_user.id) ? (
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
          <div className="space-y-2">
            {filteredMessages.map((msg, index) => {
              const prevMsg = filteredMessages[index - 1];
              const dayLabel = formatDayLabel(msg.created_at);
              const prevDayLabel = prevMsg
                ? formatDayLabel(prevMsg.created_at)
                : null;
              const showDayDivider = dayLabel !== prevDayLabel;
              const showUnreadDivider =
                firstUnreadMessageId === msg.id && unreadDividerCount > 0;

              const isOutgoing = msg.sender_id === currentUserId;
              const emojiOnly = msg.type === "text" && isEmojiOnly(msg.body);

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

                  {/* Unread Messages Divider (matches Signal Desktop screenshot 4) */}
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
                  ) : isOutgoing ? (
                    /* Outgoing Message */
                    <div className="group flex items-end justify-end gap-2">
                      {/* Hover Actions */}
                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 text-[var(--text-secondary)] transition">
                        <button
                          type="button"
                          onClick={() =>
                            setToast("Reactions & replies arrive in Feature 7.")
                          }
                          title="React"
                          className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <HeartReactionIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(msg.body);
                            setToast("Copied message");
                          }}
                          title="Copy"
                          className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <MoreDotsIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {emojiOnly ? (
                        <div className="flex flex-col items-end">
                          <span className="text-[36px] leading-tight select-text">
                            {msg.body}
                          </span>
                          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                            <span>{formatMessageTime(msg.created_at)}</span>
                            <MessageStatusIndicator status={msg.status} />
                          </div>
                        </div>
                      ) : (
                        <div className="max-w-[70%] rounded-[18px] bg-[var(--bubble-outgoing)] px-3.5 py-2 text-white shadow-xs">
                          <p className="whitespace-pre-wrap break-words text-[14px] leading-snug">
                            {msg.body}
                          </p>
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/80">
                            <span>{formatMessageTime(msg.created_at)}</span>
                            <MessageStatusIndicator status={msg.status} />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Incoming Message */
                    <div className="group flex items-end justify-start gap-2">
                      {emojiOnly ? (
                        <div className="flex flex-col items-start">
                          {conversation.type === "group" && msg.sender_name && (
                            <span className="mb-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                              {msg.sender_name}
                            </span>
                          )}
                          <span className="text-[36px] leading-tight select-text">
                            {msg.body}
                          </span>
                          <span className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            {formatMessageTime(msg.created_at)}
                          </span>
                        </div>
                      ) : (
                        <div className="max-w-[70%] rounded-[18px] bg-[var(--bubble-incoming)] px-3.5 py-2 text-[var(--text-primary)]">
                          {conversation.type === "group" && msg.sender_name && (
                            <div className="mb-0.5 text-[11px] font-semibold text-[var(--signal-blue)]">
                              {msg.sender_name}
                            </div>
                          )}
                          <div className="flex items-end gap-2">
                            <p className="whitespace-pre-wrap break-words text-[14px] leading-snug">
                              {msg.body}
                            </p>
                            <span className="shrink-0 text-[10px] text-[var(--text-secondary)]">
                              {formatMessageTime(msg.created_at)}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Hover Actions (matches screenshot 4) */}
                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 text-[var(--text-secondary)] transition">
                        <button
                          type="button"
                          onClick={() =>
                            setToast("Reactions & replies arrive in Feature 7.")
                          }
                          title="React"
                          className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <HeartReactionIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setToast("Reactions & replies arrive in Feature 7.")
                          }
                          title="Reply"
                          className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <ReplyArrowIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(msg.body);
                            setToast("Copied message");
                          }}
                          title="Copy"
                          className="rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                        >
                          <MoreDotsIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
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

      {/* Bottom Signal Pill Composer */}
      <div className="relative shrink-0 px-4 pb-3 pt-1">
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

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-full bg-[var(--bg-input)] px-3 py-1.5 border border-transparent focus-within:border-[var(--border-hairline)]"
        >
          <button
            type="button"
            onClick={() => setShowEmojiPicker((prev) => !prev)}
            title="Emoji"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-black/5 cursor-pointer"
          >
            <EmojiSmileyIcon className="h-5 w-5" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Message"
            className="flex-1 bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none"
          />

          {draft.trim() ? (
            <button
              type="submit"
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
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
              >
                <MicrophoneIcon className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setToast("File & image attachments arrive in Feature 7.")
                }
                title="Attach file (Feature 7)"
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 cursor-pointer"
              >
                <PlusIcon className="h-[18px] w-[18px]" />
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
