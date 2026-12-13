"use client";

import { useState, type RefObject } from "react";
import { Avatar } from "@/components/Avatar";
import {
  ComposeIcon,
  FilterLinesIcon,
  GroupAvatarIcon,
  MoreDotsIcon,
  NoteToSelfIcon,
  SearchIcon,
  StatusTickIcon,
  VerifiedCheckIcon,
} from "@/components/SignalIcons";
import { formatRelativeTime } from "@/lib/time";
import type { ConversationSummary } from "@/types/chat";

interface ChatListSidebarProps {
  currentUserId: string;
  conversations: ConversationSummary[];
  selectedId: string | null;
  searchQuery: string;
  unreadOnly: boolean;
  loading: boolean;
  onSearchChange: (q: string) => void;
  onToggleUnreadOnly: () => void;
  onSelectConversation: (conv: ConversationSummary) => void;
  onOpenNewChat: () => void;
  onOpenNewGroup: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
  searchInputRef?: RefObject<HTMLInputElement | null>;
}

function ConversationAvatar({ conv }: { conv: ConversationSummary }) {
  if (conv.type === "note_to_self") {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E3E5EA] text-[var(--text-primary)]">
        <NoteToSelfIcon className="h-5 w-5" />
      </div>
    );
  }
  if (conv.type === "group") {
    if (conv.avatar_url) {
      return (
        <Avatar
          name={conv.title}
          color={conv.avatar_color}
          imageUrl={conv.avatar_url}
          size="lg"
        />
      );
    }
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
        <GroupAvatarIcon className="h-5 w-5" />
      </div>
    );
  }
  return (
    <Avatar
      name={conv.title}
      color={conv.avatar_color}
      imageUrl={conv.avatar_url}
      size="lg"
      online={conv.is_online}
    />
  );
}

export function ChatListSidebar({
  currentUserId,
  conversations,
  selectedId,
  searchQuery,
  unreadOnly,
  loading,
  onSearchChange,
  onToggleUnreadOnly,
  onSelectConversation,
  onOpenNewChat,
  onOpenNewGroup,
  onOpenSettings,
  onSignOut,
  searchInputRef,
}: ChatListSidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <section className="flex w-full md:w-[310px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)]">
      {/* Header Row */}
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <h2 className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]">
          Chats
        </h2>

        <div className="relative flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenNewChat}
            title="New chat or contact (Compose)"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ComposeIcon className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            title="More options"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <MoreDotsIcon className="h-5 w-5" />
          </button>

          {menuOpen && (
            <div
              onMouseLeave={() => setMenuOpen(false)}
              className="absolute right-0 top-9 z-30 w-44 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] py-1.5 shadow-lg text-sm"
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenNewChat();
                }}
                className="w-full px-3.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                New chat / contact
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenNewGroup();
                }}
                className="w-full px-3.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                New group
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                className="w-full px-3.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Profile &amp; Settings
              </button>
              <div className="my-1 border-t border-[var(--border-hairline)]" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSignOut();
                }}
                className="w-full px-3.5 py-2 text-left text-red-600 hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Search Bar & Unread Filter */}
      <div className="flex items-center gap-2 px-3 pb-2.5">
        <div className="flex flex-1 items-center gap-2 rounded-full bg-[var(--bg-input)] px-3 py-1.5 border border-transparent focus-within:border-[var(--signal-blue)]">
          <SearchIcon className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search (Ctrl+K)"
            className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleUnreadOnly}
          title={unreadOnly ? "Showing unread only" : "Filter unread chats"}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
            unreadOnly
              ? "bg-[var(--signal-blue)] text-white"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <FilterLinesIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
        {loading ? (
          <div className="px-3 py-6 text-center text-xs text-[var(--text-secondary)]">
            Loading conversations...
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-xs text-[var(--text-secondary)]">
              {unreadOnly
                ? "No unread conversations."
                : searchQuery
                  ? `No chats matching "${searchQuery}".`
                  : "No conversations yet."}
            </p>
            {!unreadOnly && !searchQuery && (
              <button
                type="button"
                onClick={onOpenNewChat}
                className="mt-2 text-xs font-medium text-[var(--signal-blue)] hover:underline cursor-pointer"
              >
                Start a new chat
              </button>
            )}
          </div>
        ) : (
          conversations.map((conv) => {
            const isSelected = conv.id === selectedId;
            const lastMsg = conv.last_message;
            const sentByMe = lastMsg?.sender_id === currentUserId;

            let previewText = "No messages yet";
            if (lastMsg) {
              if (lastMsg.type === "deleted") {
                previewText = sentByMe
                  ? "You deleted this message"
                  : "This message was deleted";
              } else if (lastMsg.type === "system") {
                previewText = lastMsg.body;
              } else if (sentByMe && conv.type !== "note_to_self") {
                previewText = `You: ${lastMsg.body}`;
              } else if (conv.type === "group" && lastMsg.sender_name) {
                previewText = `${lastMsg.sender_name}: ${lastMsg.body}`;
              } else {
                previewText = lastMsg.body;
              }
            }

            const timestampSource = lastMsg?.created_at ?? conv.updated_at;

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv)}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition cursor-pointer ${
                  isSelected
                    ? "bg-[var(--bg-active-chat)]"
                    : "hover:bg-[var(--bg-hover)]"
                }`}
              >
                <ConversationAvatar conv={conv} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1">
                      <span
                        className={`truncate text-[14px] ${
                          conv.unread_count > 0
                            ? "font-semibold text-[var(--text-primary)]"
                            : "font-medium text-[var(--text-primary)]"
                        }`}
                      >
                        {conv.title}
                      </span>
                      {conv.type === "note_to_self" && (
                        <VerifiedCheckIcon className="h-3.5 w-3.5 shrink-0 text-[var(--signal-blue)]" />
                      )}
                    </div>

                    <span className="shrink-0 text-[11px] text-[var(--text-secondary)]">
                      {formatRelativeTime(timestampSource)}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span
                      className={`truncate text-[13px] ${
                        conv.unread_count > 0
                          ? "font-medium text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {previewText}
                    </span>

                    {conv.unread_count > 0 ? (
                      <span className="flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[var(--signal-blue)] px-1 text-[10px] font-semibold text-white">
                        {conv.unread_count}
                      </span>
                    ) : (
                      sentByMe &&
                      lastMsg && (
                        <StatusTickIcon
                          status={lastMsg.status}
                          className={`h-4 w-4 shrink-0 ${
                            lastMsg.status === "read"
                              ? "text-[var(--text-secondary)]"
                              : "text-[var(--text-secondary)]/80"
                          }`}
                        />
                      )
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
