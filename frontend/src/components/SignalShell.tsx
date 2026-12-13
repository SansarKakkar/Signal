"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChatListSidebar } from "@/components/ChatListSidebar";
import { ChatPane } from "@/components/ChatPane";
import { CreateGroupModal } from "@/components/CreateGroupModal";
import { GroupInfoDrawer } from "@/components/GroupInfoDrawer";
import { LeftRail, type RailTab } from "@/components/LeftRail";
import { NewChatModal } from "@/components/NewChatModal";
import { SettingsPane } from "@/components/SettingsPane";
import { LockIcon, PhoneIcon } from "@/components/SignalIcons";
import { useAuth } from "@/context/AuthContext";
import { useSettings } from "@/context/SettingsContext";
import {
  getConversations,
  getMessages,
  getWebSocketUrl,
  markConversationRead,
  sendMessageRest,
} from "@/lib/api";
import type {
  ConversationSummary,
  MessageItem,
  WsServerEvent,
} from "@/types/chat";

export function SignalShell() {
  const { user, token, signOut } = useAuth();
  const { settings } = useSettings();

  const [activeTab, setActiveTab] = useState<RailTab>("chats");
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [groupRefreshSignal, setGroupRefreshSignal] = useState(0);

  // Feature 4: Real-time chat state
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [firstUnreadId, setFirstUnreadId] = useState<string | null>(null);
  const [unreadDividerCount, setUnreadDividerCount] = useState(0);
  const [typingByConv, setTypingByConv] = useState<
    Record<string, Record<string, string>>
  >({});
  const [wsConnected, setWsConnected] = useState(false);
  const [incomingToast, setIncomingToast] = useState<{
    conversationId: string;
    title: string;
    body: string;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const activeTabRef = useRef<RailTab>("chats");
  const settingsRef = useRef(settings);
  const typingTimeoutsRef = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {}
  );

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    if (!incomingToast) return;
    const id = setTimeout(() => setIncomingToast(null), 4000);
    return () => clearTimeout(id);
  }, [incomingToast]);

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

  // Load message history when switching conversations and mark incoming messages read.
  useEffect(() => {
    if (!selectedId || activeTab !== "chats") {
      setMessages([]);
      setFirstUnreadId(null);
      setUnreadDividerCount(0);
      return;
    }

    let cancelled = false;
    setMessagesLoading(true);
    setFirstUnreadId(null);
    setUnreadDividerCount(0);
    setShowGroupInfo(false);

    getMessages(selectedId)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.messages);
        setFirstUnreadId(res.first_unread_message_id);
        setUnreadDividerCount(res.unread_count);

        if (res.unread_count > 0 && settingsRef.current.readReceipts) {
          const lastId = res.messages[res.messages.length - 1]?.id;
          markConversationRead(selectedId, lastId).catch(() => {});
          setConversations((prev) =>
            prev.map((c) =>
              c.id === selectedId ? { ...c, unread_count: 0 } : c
            )
          );
        }
      })
      .catch(() => {
        if (!cancelled) setMessages([]);
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, activeTab]);

  // Persistent WebSocket connection with automatic reconnect.
  useEffect(() => {
    if (!token || !user) return;

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      if (disposed || !token) return;
      const ws = new WebSocket(getWebSocketUrl(token));
      wsRef.current = ws;

      ws.onopen = () => {
        if (!disposed) setWsConnected(true);
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsConnected(false);
        wsRef.current = null;
        reconnectTimer = setTimeout(connect, 2500);
      };

      ws.onerror = () => {
        ws.close();
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as WsServerEvent;
          handleWsEvent(payload);
        } catch {
          // Ignore malformed frames.
        }
      };
    }

    function handleWsEvent(event: WsServerEvent) {
      if (event.type === "message.new") {
        const msg = event.message;
        const isCurrentChat =
          activeTabRef.current === "chats" &&
          selectedIdRef.current === event.conversation_id;

        if (isCurrentChat) {
          setMessages((prev) => {
            if (msg.client_temp_id) {
              const idx = prev.findIndex((m) => m.id === msg.client_temp_id);
              if (idx !== -1) {
                const next = [...prev];
                next[idx] = msg;
                return next;
              }
            }
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });

          if (msg.sender_id !== user?.id && settingsRef.current.readReceipts) {
            wsRef.current?.send(
              JSON.stringify({
                type: "message.read",
                conversation_id: event.conversation_id,
                last_message_id: msg.id,
              })
            );
          }
        } else if (
          msg.sender_id !== user?.id &&
          msg.type !== "system" &&
          settingsRef.current.notificationsEnabled
        ) {
          const mode = settingsRef.current.notificationPreview;
          const senderLabel = msg.sender_name || "New message";
          setIncomingToast({
            conversationId: event.conversation_id,
            title: mode === "none" ? "Signal" : senderLabel,
            body:
              mode === "full"
                ? msg.body
                : mode === "name"
                  ? "Sent you a message"
                  : "New encrypted message",
          });
        }

        // Update conversation preview, unread count, and move thread to top.
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === event.conversation_id);
          if (!exists) {
            loadConversations();
            return prev;
          }
          const updated = prev.map((c) => {
            if (c.id !== event.conversation_id) return c;
            const incrementUnread =
              !isCurrentChat && msg.sender_id !== user?.id ? 1 : 0;
            return {
              ...c,
              unread_count: isCurrentChat ? 0 : c.unread_count + incrementUnread,
              updated_at: msg.created_at,
              last_message: {
                id: msg.id,
                sender_id: msg.sender_id,
                sender_name: msg.sender_name,
                type: msg.type,
                body: msg.body,
                status: msg.status,
                created_at: msg.created_at,
              },
            };
          });
          updated.sort(
            (a, b) =>
              new Date(b.updated_at).getTime() -
              new Date(a.updated_at).getTime()
          );
          return updated;
        });

        // Clear sender's typing indicator once their message arrives.
        if (msg.sender_id) {
          setTypingByConv((prev) => {
            const convMap = prev[event.conversation_id];
            if (!convMap || !convMap[msg.sender_id!]) return prev;
            const nextConv = { ...convMap };
            delete nextConv[msg.sender_id!];
            return { ...prev, [event.conversation_id]: nextConv };
          });
        }
      } else if (event.type === "message.delivered") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === event.message_id && m.status === "sent"
              ? { ...m, status: "delivered" }
              : m
          )
        );
        setConversations((prev) =>
          prev.map((c) =>
            c.id === event.conversation_id &&
            c.last_message?.id === event.message_id &&
            c.last_message.status === "sent"
              ? {
                  ...c,
                  last_message: { ...c.last_message, status: "delivered" },
                }
              : c
          )
        );
      } else if (event.type === "message.read") {
        if (selectedIdRef.current === event.conversation_id) {
          setMessages((prev) =>
            prev.map((m) =>
              m.sender_id === user?.id && m.status !== "read"
                ? { ...m, status: "read" }
                : m
            )
          );
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === event.conversation_id &&
            c.last_message &&
            c.last_message.sender_id === user?.id
              ? { ...c, last_message: { ...c.last_message, status: "read" } }
              : c
          )
        );
      } else if (event.type === "typing.start" || event.type === "typing.stop") {
        const key = `${event.conversation_id}:${event.user_id}`;
        if (typingTimeoutsRef.current[key]) {
          clearTimeout(typingTimeoutsRef.current[key]);
        }

        if (event.type === "typing.start") {
          setTypingByConv((prev) => ({
            ...prev,
            [event.conversation_id]: {
              ...(prev[event.conversation_id] ?? {}),
              [event.user_id]: event.display_name,
            },
          }));
          typingTimeoutsRef.current[key] = setTimeout(() => {
            setTypingByConv((prev) => {
              const convMap = prev[event.conversation_id];
              if (!convMap) return prev;
              const nextConv = { ...convMap };
              delete nextConv[event.user_id];
              return { ...prev, [event.conversation_id]: nextConv };
            });
          }, 3000);
        } else {
          setTypingByConv((prev) => {
            const convMap = prev[event.conversation_id];
            if (!convMap) return prev;
            const nextConv = { ...convMap };
            delete nextConv[event.user_id];
            return { ...prev, [event.conversation_id]: nextConv };
          });
        }
      } else if (event.type === "presence.update") {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.type !== "direct" || c.other_user?.id !== event.user_id) {
              return c;
            }
            return {
              ...c,
              is_online: event.is_online,
              last_seen_at: event.last_seen_at,
              other_user: {
                ...c.other_user,
                is_online: event.is_online,
                last_seen_at: event.last_seen_at,
              },
            };
          })
        );
      } else if (event.type === "group.updated") {
        loadConversations();
        if (selectedIdRef.current === event.conversation_id) {
          setGroupRefreshSignal((n) => n + 1);
          getMessages(event.conversation_id)
            .then((res) => setMessages(res.messages))
            .catch(() => {});
        }
      }
    }

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      Object.values(typingTimeoutsRef.current).forEach(clearTimeout);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [token, user, loadConversations]);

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

  async function handleSendMessage(body: string) {
    if (!selectedConv || !user) return;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    const optimistic: MessageItem = {
      id: tempId,
      conversation_id: selectedConv.id,
      sender_id: user.id,
      sender_name: user.display_name,
      type: "text",
      body,
      reply_to_id: null,
      attachment_url: null,
      status: "sending",
      created_at: nowIso,
      client_temp_id: tempId,
    };

    setMessages((prev) => [...prev, optimistic]);
    setConversations((prev) => {
      const updated = prev.map((c) =>
        c.id === selectedConv.id
          ? {
              ...c,
              updated_at: nowIso,
              last_message: {
                id: tempId,
                sender_id: user.id,
                sender_name: user.display_name,
                type: "text" as const,
                body,
                status: "sent" as const,
                created_at: nowIso,
              },
            }
          : c
      );
      updated.sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
      return updated;
    });

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "message.send",
          conversation_id: selectedConv.id,
          body,
          client_temp_id: tempId,
        })
      );
      return;
    }

    try {
      const saved = await sendMessageRest(selectedConv.id, body, tempId);
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? saved : m))
      );
    } catch {
      // Leave optimistic message visible if request fails; user can retry.
    }
  }

  function handleTypingChange(isTyping: boolean) {
    if (!selectedConv || !wsRef.current) return;
    if (!settings.typingIndicators) return;
    if (wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: isTyping ? "typing.start" : "typing.stop",
        conversation_id: selectedConv.id,
      })
    );
  }

  const activeTypingUsers = selectedConv
    ? Object.values(typingByConv[selectedConv.id] ?? {})
    : [];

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
          onOpenNewGroup={() => setShowCreateGroup(true)}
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
          <SettingsPane onBackToChats={() => setActiveTab("chats")} />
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
          <div className="flex flex-1 min-h-0 min-w-0">
            <ChatPane
              currentUserId={user.id}
              conversation={selectedConv}
              messages={messages}
              loading={messagesLoading}
              firstUnreadMessageId={firstUnreadId}
              unreadDividerCount={unreadDividerCount}
              typingUsers={activeTypingUsers}
              wsConnected={wsConnected}
              onSendMessage={handleSendMessage}
              onTypingChange={handleTypingChange}
              onOpenCallsPlaceholder={() => setActiveTab("calls")}
              onToggleGroupInfo={() => setShowGroupInfo((prev) => !prev)}
            />
            {selectedConv.type === "group" && showGroupInfo && (
              <GroupInfoDrawer
                conversationId={selectedConv.id}
                currentUserId={user.id}
                refreshSignal={groupRefreshSignal}
                onClose={() => setShowGroupInfo(false)}
                onGroupMutated={loadConversations}
                onLeftGroup={(leftId) => {
                  setConversations((prev) => prev.filter((c) => c.id !== leftId));
                  setSelectedId(null);
                  loadConversations();
                }}
              />
            )}
          </div>
        )}
      </main>

      {/* New Chat & Add Contact Modal */}
      {showNewChat && (
        <NewChatModal
          currentUser={user}
          onClose={() => setShowNewChat(false)}
          onSelectConversation={handleSelectFromModal}
          onOpenNewGroup={() => setShowCreateGroup(true)}
        />
      )}

      {/* Create Group Modal */}
      {showCreateGroup && (
        <CreateGroupModal
          onClose={() => setShowCreateGroup(false)}
          onGroupCreated={handleSelectFromModal}
        />
      )}

      {/* Real-Time In-App Notification Toast */}
      {incomingToast && (
        <button
          type="button"
          onClick={() => {
            setSelectedId(incomingToast.conversationId);
            setActiveTab("chats");
            setIncomingToast(null);
          }}
          className="fixed top-4 right-4 z-50 flex max-w-xs items-start gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] p-3.5 text-left shadow-xl transition hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--signal-blue)] text-xs font-semibold text-white">
            S
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold">
              {incomingToast.title}
            </div>
            <div className="truncate text-xs text-[var(--text-secondary)]">
              {incomingToast.body}
            </div>
          </div>
        </button>
      )}
    </div>
  );
}
