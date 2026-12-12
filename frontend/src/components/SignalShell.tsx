"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { ChatListSidebar } from "@/components/ChatListSidebar";
import { LeftRail, type RailTab } from "@/components/LeftRail";
import { NewChatModal } from "@/components/NewChatModal";
import {
  GroupAvatarIcon,
  LockIcon,
  MoreDotsIcon,
  NoteToSelfIcon,
  PhoneIcon,
  SearchIcon,
  VerifiedCheckIcon,
  VideoIcon,
} from "@/components/SignalIcons";
import { useAuth } from "@/context/AuthContext";
import { getConversations } from "@/lib/api";
import { formatPresence } from "@/lib/time";
import type { ConversationSummary } from "@/types/chat";

export function SignalShell() {
  const { user, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState<RailTab>("chats");
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showNewChat, setShowNewChat] = useState(false);

  const loadConversations = useCallback(async () => {
    try {
      const list = await getConversations(searchQuery, unreadOnly);
      setConversations(list);
      setSelectedId((current) => {
        if (current && list.some((c) => c.id === current)) return current;
        return list[0]?.id ?? null;
      });
    } catch {
      // Keep previous list on transient fetch failures.
    } finally {
      setLoading(false);
    }
  }, [searchQuery, unreadOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadConversations();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadConversations]);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unread_count, 0),
    [conversations]
  );

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId]
  );

  if (!user) return null;

  function handleSelectFromModal(conv: ConversationSummary) {
    setConversations((prev) => {
      const without = prev.filter((item) => item.id !== conv.id);
      return [conv, ...without];
    });
    setSelectedId(conv.id);
    setActiveTab("chats");
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-chat)] text-[var(--text-primary)]">
      {/* 1. Far-Left Vertical Rail */}
      <LeftRail
        user={user}
        activeTab={activeTab}
        totalUnread={totalUnread}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === "chats") setSidebarVisible(true);
        }}
        onToggleSidebar={() => setSidebarVisible((prev) => !prev)}
      />

      {/* 2. Middle Sidebar (Chats list when activeTab === "chats") */}
      {activeTab === "chats" && sidebarVisible && (
        <ChatListSidebar
          currentUserId={user.id}
          conversations={conversations}
          selectedId={selectedId}
          searchQuery={searchQuery}
          unreadOnly={unreadOnly}
          loading={loading}
          onSearchChange={setSearchQuery}
          onToggleUnreadOnly={() => setUnreadOnly((prev) => !prev)}
          onSelectConversation={(conv) => setSelectedId(conv.id)}
          onOpenNewChat={() => setShowNewChat(true)}
          onOpenSettings={() => setActiveTab("settings")}
          onSignOut={signOut}
        />
      )}

      {/* 3. Right Content Pane */}
      <main className="flex flex-1 flex-col bg-[var(--bg-chat)] min-w-0">
        {activeTab === "calls" && (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
              <PhoneIcon className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">Calls — Coming Soon</h2>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Encrypted voice and video calling are mocked as a placeholder in this Signal clone.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("chats")}
              className="mt-5 rounded-full bg-[var(--signal-blue)] px-5 py-2 text-xs font-medium text-white hover:bg-[var(--signal-blue-hover)] cursor-pointer"
            >
              Back to Chats
            </button>
          </div>
        )}

        {activeTab === "stories" && (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--bg-sidebar)] text-[var(--text-secondary)] text-xl">
              ✦
            </div>
            <h2 className="mt-4 text-lg font-semibold">Stories — Coming Soon</h2>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              24-hour disappearing stories will be available in a future update.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("chats")}
              className="mt-5 rounded-full bg-[var(--signal-blue)] px-5 py-2 text-xs font-medium text-white hover:bg-[var(--signal-blue-hover)] cursor-pointer"
            >
              Back to Chats
            </button>
          </div>
        )}

        {activeTab === "settings" && (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <Avatar
              name={user.display_name}
              color={user.avatar_color}
              imageUrl={user.avatar_url}
              size="xl"
              online={user.is_online}
            />
            <h2 className="mt-4 text-lg font-semibold">{user.display_name}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {user.phone_number}
              {user.username ? ` · @${user.username}` : ""}
            </p>
            <p className="mt-3 max-w-sm text-xs text-[var(--text-secondary)]">
              Full Signal Settings (Appearance, Privacy, Notifications, Linked Devices) will be added in Feature 6.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("chats")}
                className="rounded-full bg-[var(--signal-blue)] px-5 py-2 text-xs font-medium text-white hover:bg-[var(--signal-blue-hover)] cursor-pointer"
              >
                Back to Chats
              </button>
              <button
                type="button"
                onClick={signOut}
                className="rounded-full border border-[var(--border-hairline)] px-5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
              >
                Log out
              </button>
            </div>
          </div>
        )}

        {activeTab === "chats" && !selectedConv && (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-sidebar)] text-[var(--signal-blue)]">
              <LockIcon className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold">
              Select a chat to start messaging
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              End-to-end encrypted (simulated) · SQLite persisted
            </p>
          </div>
        )}

        {activeTab === "chats" && selectedConv && (
          <>
            {/* Chat Header (matches Signal Desktop) */}
            <header className="flex h-[58px] shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-5">
              <div className="flex items-center gap-3 min-w-0">
                {selectedConv.type === "note_to_self" ? (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E3E5EA]">
                    <NoteToSelfIcon className="h-4 w-4" />
                  </div>
                ) : selectedConv.type === "group" ? (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
                    <GroupAvatarIcon className="h-4 w-4" />
                  </div>
                ) : (
                  <Avatar
                    name={selectedConv.title}
                    color={selectedConv.avatar_color}
                    imageUrl={selectedConv.avatar_url}
                    size="sm"
                    online={selectedConv.is_online}
                  />
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-[15px] font-semibold">
                      {selectedConv.title}
                    </h3>
                    {selectedConv.type === "note_to_self" && (
                      <VerifiedCheckIcon className="h-3.5 w-3.5 text-[var(--signal-blue)]" />
                    )}
                  </div>
                  <p className="truncate text-[11px] text-[var(--text-secondary)]">
                    {selectedConv.type === "direct"
                      ? formatPresence(
                          selectedConv.is_online,
                          selectedConv.last_seen_at
                        )
                      : selectedConv.type === "group"
                        ? `${selectedConv.member_count} members`
                        : "Personal notes"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[var(--text-secondary)]">
                {selectedConv.type === "direct" && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveTab("calls")}
                      title="Video call (Placeholder)"
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <VideoIcon className="h-[18px] w-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("calls")}
                      title="Voice call (Placeholder)"
                      className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <PhoneIcon className="h-[17px] w-[17px]" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  title="Search in chat"
                  className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <SearchIcon className="h-[17px] w-[17px]" />
                </button>
                <button
                  type="button"
                  title="Conversation options"
                  className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <MoreDotsIcon className="h-[18px] w-[18px]" />
                </button>
              </div>
            </header>

            {/* Signal Center Conversation Identity Card (from screenshots 1, 2, 4) */}
            <div className="flex flex-1 flex-col items-center overflow-y-auto px-6 py-10">
              <div className="flex w-full max-w-[270px] flex-col items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] px-6 py-6 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                {selectedConv.type === "note_to_self" ? (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E3E5EA]">
                    <NoteToSelfIcon className="h-7 w-7" />
                  </div>
                ) : selectedConv.type === "group" ? (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
                    <GroupAvatarIcon className="h-7 w-7" />
                  </div>
                ) : (
                  <Avatar
                    name={selectedConv.title}
                    color={selectedConv.avatar_color}
                    imageUrl={selectedConv.avatar_url}
                    size="xl"
                    online={selectedConv.is_online}
                  />
                )}

                <div className="mt-3 flex items-center gap-1 text-[17px] font-semibold">
                  <span>{selectedConv.title}</span>
                  <span className="text-[var(--text-secondary)]">›</span>
                </div>

                {selectedConv.other_user && (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {selectedConv.other_user.phone_number}
                  </p>
                )}

                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  {selectedConv.type === "group"
                    ? `${selectedConv.member_count} group members`
                    : selectedConv.type === "note_to_self"
                      ? "Private notes synced to your account"
                      : "End-to-end encrypted (simulated)"}
                </p>
              </div>

              <div className="mt-6 rounded-full bg-[var(--bg-sidebar)] px-4 py-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                Today
              </div>

              <p className="mt-4 max-w-sm text-center text-xs text-[var(--text-secondary)]">
                Chat pane ready — <strong>Feature 4</strong> will add live WebSocket messaging,
                message bubbles, unread divider, typing indicators, and delivery ticks here.
              </p>
            </div>
          </>
        )}
      </main>

      {/* New Chat & Add Contact Modal */}
      {showNewChat && (
        <NewChatModal
          currentUser={user}
          onClose={() => setShowNewChat(false)}
          onSelectConversation={handleSelectFromModal}
        />
      )}
    </div>
  );
}
