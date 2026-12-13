"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { GroupAvatarIcon, SearchIcon } from "@/components/SignalIcons";
import { createGroup, searchUsers } from "@/lib/api";
import type { User } from "@/types/auth";
import type { ConversationSummary, UserSearchResult } from "@/types/chat";

interface CreateGroupModalProps {
  onClose: () => void;
  onGroupCreated: (conv: ConversationSummary) => void;
}

export function CreateGroupModal({
  onClose,
  onGroupCreated,
}: CreateGroupModalProps) {
  const [groupName, setGroupName] = useState("");
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<UserSearchResult[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<Record<string, User>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      searchUsers(query)
        .then(setCandidates)
        .catch(() => setCandidates([]))
        .finally(() => setLoading(false));
    }, 120);
    return () => clearTimeout(timer);
  }, [query]);

  function toggleMember(user: User) {
    setSelectedUsers((prev) => {
      const next = { ...prev };
      if (next[user.id]) {
        delete next[user.id];
      } else {
        next[user.id] = user;
      }
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createGroup(
        groupName.trim(),
        Object.keys(selectedUsers)
      );
      onGroupCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create group.");
    } finally {
      setBusy(false);
    }
  }

  const selectedList = Object.values(selectedUsers);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-3.5">
          <h3 className="text-base font-semibold">New Group</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0">
          {/* Group Name + Icon */}
          <div className="flex items-center gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
              <GroupAvatarIcon className="h-6 w-6" />
            </div>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name"
              autoFocus
              className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3.5 py-2 text-sm outline-none focus:border-[var(--signal-blue)]"
              required
            />
          </div>

          {/* Selected Member Chips */}
          {selectedList.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-4 py-2.5">
              {selectedList.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => toggleMember(u)}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--signal-blue)]/10 px-2.5 py-1 text-xs font-medium text-[var(--signal-blue)] hover:bg-[var(--signal-blue)]/20 cursor-pointer"
                >
                  <span>{u.display_name}</span>
                  <span>✕</span>
                </button>
              ))}
            </div>
          )}

          {/* Member Search */}
          <div className="px-4 py-2.5 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2 rounded-full bg-[var(--bg-input)] px-3 py-1.5">
              <SearchIcon className="h-4 w-4 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Add members by name, phone, or @username"
                className="w-full bg-transparent text-xs outline-none placeholder:text-[var(--text-secondary)]"
              />
            </div>
            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          </div>

          {/* Candidate List */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
            {loading ? (
              <p className="px-2 py-3 text-xs text-[var(--text-secondary)]">
                Loading users...
              </p>
            ) : candidates.length === 0 ? (
              <p className="px-2 py-3 text-xs text-[var(--text-secondary)]">
                No matching users found.
              </p>
            ) : (
              candidates.map(({ user }) => {
                const checked = Boolean(selectedUsers[user.id]);
                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => toggleMember(user)}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={user.display_name}
                        color={user.avatar_color}
                        imageUrl={user.avatar_url}
                        size="md"
                        online={user.is_online}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {user.display_name}
                        </div>
                        <div className="truncate text-xs text-[var(--text-secondary)]">
                          {user.phone_number}
                          {user.username ? ` · @${user.username}` : ""}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] ${
                        checked
                          ? "border-[var(--signal-blue)] bg-[var(--signal-blue)] text-white"
                          : "border-[var(--border-hairline)]"
                      }`}
                    >
                      {checked ? "✓" : ""}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-hairline)] px-5 py-3">
            <span className="text-xs text-[var(--text-secondary)]">
              {selectedList.length}{" "}
              {selectedList.length === 1 ? "member" : "members"} selected
            </span>
            <button
              type="submit"
              disabled={busy || !groupName.trim()}
              className="rounded-full bg-[var(--signal-blue)] px-5 py-2 text-xs font-medium text-white hover:bg-[var(--signal-blue-hover)] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Creating..." : "Create Group"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
