"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import {
  GroupAvatarIcon,
  NoteToSelfIcon,
  SearchIcon,
  VerifiedCheckIcon,
} from "@/components/SignalIcons";
import {
  addContact,
  deleteContact,
  getContacts,
  openDirectConversation,
  searchUsers,
} from "@/lib/api";
import { formatPresence } from "@/lib/time";
import type { User } from "@/types/auth";
import type {
  Contact,
  ConversationSummary,
  UserSearchResult,
} from "@/types/chat";

interface NewChatModalProps {
  currentUser: User;
  onClose: () => void;
  onSelectConversation: (conv: ConversationSummary) => void;
  onOpenNewGroup: () => void;
}

export function NewChatModal({
  currentUser,
  onClose,
  onSelectConversation,
  onOpenNewGroup,
}: NewChatModalProps) {
  const [query, setQuery] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [directory, setDirectory] = useState<UserSearchResult[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newIdentifier, setNewIdentifier] = useState("");
  const [newNickname, setNewNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadData(search = "") {
    setLoading(true);
    try {
      const [contactList, userResults] = await Promise.all([
        getContacts(),
        searchUsers(search),
      ]);
      setContacts(contactList);
      setDirectory(userResults);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load contacts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData(query);
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  async function handleStartChat(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const conv = await openDirectConversation(userId);
      onSelectConversation(conv);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open chat.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    if (!newIdentifier.trim()) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const added = await addContact(newIdentifier.trim(), newNickname.trim());
      setFeedback(`Added ${added.nickname || added.user.display_name} to contacts.`);
      setNewIdentifier("");
      setNewNickname("");
      setShowAddForm(false);
      await loadData(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add contact.");
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickAdd(identifier: string) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const added = await addContact(identifier);
      setFeedback(`Added ${added.user.display_name} to contacts.`);
      await loadData(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add contact.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteContact(contactId: string, name: string) {
    setBusy(true);
    setError(null);
    try {
      await deleteContact(contactId);
      setFeedback(`Removed ${name} from contacts.`);
      await loadData(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove contact.");
    } finally {
      setBusy(false);
    }
  }

  const filteredContacts = contacts.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [c.nickname, c.user.display_name, c.user.phone_number, c.user.username]
      .filter(Boolean)
      .some((val) => val!.toLowerCase().includes(q));
  });

  const nonContactUsers = directory.filter((item) => !item.is_contact);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-md flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            New Chat &amp; Contacts
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setError(null);
                setFeedback(null);
              }}
              className="rounded-full bg-[var(--signal-blue)] px-3 py-1 text-xs font-medium text-white hover:bg-[var(--signal-blue-hover)] cursor-pointer"
            >
              {showAddForm ? "Close" : "+ Add Contact"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Add Contact Inline Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddContact}
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-5 py-3.5 space-y-2.5"
          >
            <div className="text-xs font-medium text-[var(--text-primary)]">
              Add contact by phone number or @username
            </div>
            <input
              type="text"
              value={newIdentifier}
              onChange={(e) => setNewIdentifier(e.target.value)}
              placeholder="+91 73473 31955 or @elena"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] px-3 py-2 text-sm outline-none focus:border-[var(--signal-blue)]"
              required
            />
            <input
              type="text"
              value={newNickname}
              onChange={(e) => setNewNickname(e.target.value)}
              placeholder="Nickname (optional)"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] px-3 py-2 text-sm outline-none focus:border-[var(--signal-blue)]"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[var(--signal-blue)] py-2 text-xs font-medium text-white hover:bg-[var(--signal-blue-hover)] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving..." : "Save Contact"}
            </button>
          </form>
        )}

        {/* Search Input */}
        <div className="px-4 py-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2 rounded-full bg-[var(--bg-input)] px-3.5 py-2">
            <SearchIcon className="h-4 w-4 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, number, or @username"
              className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]"
            />
          </div>
          {error && (
            <p className="mt-2 text-xs text-red-600">{error}</p>
          )}
          {feedback && (
            <p className="mt-2 text-xs text-emerald-600">{feedback}</p>
          )}
        </div>

        {/* Scrollable Results */}
        <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-4">
          {/* New Group & Note to Self Quick Rows */}
          {!query.trim() && (
            <div className="space-y-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onClose();
                  onOpenNewGroup();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
                  <GroupAvatarIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    New Group
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Start a group chat with multiple members
                  </div>
                </div>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleStartChat(currentUser.id)}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E3E5EA] text-[var(--text-primary)]">
                  <NoteToSelfIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-sm font-medium text-[var(--text-primary)]">
                    <span>Note to Self</span>
                    <VerifiedCheckIcon className="h-3.5 w-3.5 text-[var(--signal-blue)]" />
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Messages saved for yourself
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Saved Contacts */}
          <div>
            <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Contacts ({filteredContacts.length})
            </div>
            {loading ? (
              <p className="px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                Loading...
              </p>
            ) : filteredContacts.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-[var(--text-secondary)]">
                No matching contacts.
              </p>
            ) : (
              filteredContacts.map((contact) => {
                const label = contact.nickname || contact.user.display_name;
                return (
                  <div
                    key={contact.id}
                    className="group flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-[var(--bg-hover)]"
                  >
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStartChat(contact.user.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <Avatar
                        name={label}
                        color={contact.user.avatar_color}
                        imageUrl={contact.user.avatar_url}
                        size="md"
                        online={contact.user.is_online}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {label}
                        </div>
                        <div className="truncate text-xs text-[var(--text-secondary)]">
                          {formatPresence(
                            contact.user.is_online,
                            contact.user.last_seen_at
                          )}{" "}
                          · {contact.user.phone_number}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(contact.id, label)}
                      title="Remove contact"
                      className="opacity-0 group-hover:opacity-100 rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 transition cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Other Signal Users */}
          {nonContactUsers.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Other Signal Users
              </div>
              {nonContactUsers.map(({ user }) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-[var(--bg-hover)]"
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStartChat(user.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <Avatar
                      name={user.display_name}
                      color={user.avatar_color}
                      imageUrl={user.avatar_url}
                      size="md"
                      online={user.is_online}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {user.display_name}
                      </div>
                      <div className="truncate text-xs text-[var(--text-secondary)]">
                        {user.phone_number}
                        {user.username ? ` · @${user.username}` : ""}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickAdd(user.phone_number)}
                    className="rounded-full border border-[var(--border-hairline)] px-2.5 py-1 text-[11px] font-medium text-[var(--signal-blue)] hover:bg-[var(--bg-chat)] cursor-pointer"
                  >
                    + Contact
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
