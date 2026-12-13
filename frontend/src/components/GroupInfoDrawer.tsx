"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { GroupAvatarIcon, SearchIcon } from "@/components/SignalIcons";
import {
  addGroupMembers,
  getGroupDetails,
  removeGroupMember,
  renameGroup,
  searchUsers,
  updateGroupMemberRole,
} from "@/lib/api";
import type { GroupDetailsResponse, UserSearchResult } from "@/types/chat";

interface GroupInfoDrawerProps {
  conversationId: string;
  currentUserId: string;
  refreshSignal: number;
  onClose: () => void;
  onGroupMutated: () => void;
  onLeftGroup: (conversationId: string) => void;
}

export function GroupInfoDrawer({
  conversationId,
  currentUserId,
  refreshSignal,
  onClose,
  onGroupMutated,
  onLeftGroup,
}: GroupInfoDrawerProps) {
  const [details, setDetails] = useState<GroupDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  const [showAddPicker, setShowAddPicker] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [candidates, setCandidates] = useState<UserSearchResult[]>([]);

  const loadDetails = useCallback(async () => {
    try {
      const res = await getGroupDetails(conversationId);
      setDetails(res);
      setNameDraft(res.conversation.title);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load group.");
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    setLoading(true);
    loadDetails();
  }, [loadDetails, refreshSignal]);

  useEffect(() => {
    if (!showAddPicker) return;
    const timer = setTimeout(() => {
      searchUsers(userQuery)
        .then(setCandidates)
        .catch(() => setCandidates([]));
    }, 120);
    return () => clearTimeout(timer);
  }, [showAddPicker, userQuery]);

  const myMember = details?.members.find((m) => m.user.id === currentUserId);
  const isAdmin = myMember?.role === "admin";
  const existingIds = new Set(details?.members.map((m) => m.user.id) ?? []);
  const addableUsers = candidates.filter((c) => !existingIds.has(c.user.id));

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await renameGroup(conversationId, nameDraft.trim());
      setEditingName(false);
      await loadDetails();
      onGroupMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename group.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMember(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const updated = await addGroupMembers(conversationId, [userId]);
      setDetails(updated);
      onGroupMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleRole(userId: string, nextRole: "admin" | "member") {
    setBusy(true);
    setError(null);
    try {
      const updated = await updateGroupMemberRole(
        conversationId,
        userId,
        nextRole
      );
      setDetails(updated);
      onGroupMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update role.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveOrLeave(userId: string) {
    setBusy(true);
    setError(null);
    try {
      await removeGroupMember(conversationId, userId);
      if (userId === currentUserId) {
        onLeftGroup(conversationId);
        onClose();
      } else {
        await loadDetails();
        onGroupMutated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="flex w-[320px] shrink-0 flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)]">
      {/* Drawer Header */}
      <div className="flex h-[58px] items-center justify-between border-b border-[var(--border-hairline)] px-4">
        <h3 className="text-sm font-semibold">Group Details</h3>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          ✕
        </button>
      </div>

      {loading || !details ? (
        <div className="p-5 text-xs text-[var(--text-secondary)]">
          {error || "Loading group details..."}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Group Identity */}
          <div className="flex flex-col items-center rounded-2xl bg-[var(--bg-chat)] p-4 text-center border border-[var(--border-hairline)]">
            {details.conversation.avatar_url ? (
              <Avatar
                name={details.conversation.title}
                color={details.conversation.avatar_color}
                imageUrl={details.conversation.avatar_url}
                size="xl"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#DCD9D0] text-[#4E4C46]">
                <GroupAvatarIcon className="h-7 w-7" />
              </div>
            )}

            {!editingName ? (
              <div className="mt-3 flex items-center gap-2">
                <h4 className="text-base font-semibold">
                  {details.conversation.title}
                </h4>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="text-xs font-medium text-[var(--signal-blue)] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleRename} className="mt-3 flex w-full gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-input)] px-2.5 py-1 text-xs outline-none focus:border-[var(--signal-blue)]"
                  required
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[var(--signal-blue)] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}

            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {details.members.length}{" "}
              {details.members.length === 1 ? "member" : "members"}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Admin: Add Members */}
          {isAdmin && (
            <div className="rounded-2xl bg-[var(--bg-chat)] border border-[var(--border-hairline)] p-3">
              <button
                type="button"
                onClick={() => setShowAddPicker((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-semibold text-[var(--signal-blue)] cursor-pointer"
              >
                <span>+ Add members</span>
                <span>{showAddPicker ? "Hide" : "Select"}</span>
              </button>

              {showAddPicker && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2 rounded-full bg-[var(--bg-input)] px-3 py-1.5">
                    <SearchIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    <input
                      type="text"
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                      placeholder="Search users to add"
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {addableUsers.length === 0 ? (
                      <p className="py-1 text-[11px] text-[var(--text-secondary)]">
                        No other users available to add.
                      </p>
                    ) : (
                      addableUsers.map(({ user }) => (
                        <div
                          key={user.id}
                          className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[var(--bg-hover)]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar
                              name={user.display_name}
                              color={user.avatar_color}
                              imageUrl={user.avatar_url}
                              size="sm"
                            />
                            <span className="truncate text-xs font-medium">
                              {user.display_name}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAddMember(user.id)}
                            className="rounded-full bg-[var(--signal-blue)] px-2.5 py-0.5 text-[11px] font-medium text-white cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Member Roster */}
          <div className="rounded-2xl bg-[var(--bg-chat)] border border-[var(--border-hairline)] p-3 space-y-1">
            <div className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Members ({details.members.length})
            </div>

            {details.members.map((member) => {
              const isSelf = member.user.id === currentUserId;
              return (
                <div
                  key={member.user.id}
                  className="rounded-xl px-2 py-2 hover:bg-[var(--bg-hover)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        name={member.user.display_name}
                        color={member.user.avatar_color}
                        imageUrl={member.user.avatar_url}
                        size="sm"
                        online={member.user.is_online}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold">
                            {member.user.display_name}
                            {isSelf ? " (You)" : ""}
                          </span>
                          {member.role === "admin" && (
                            <span className="rounded-full bg-[var(--signal-blue)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--signal-blue)]">
                              Admin
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-secondary)]">
                          {member.user.phone_number}
                        </div>
                      </div>
                    </div>
                  </div>

                  {isAdmin && !isSelf && (
                    <div className="mt-1.5 flex items-center gap-3 pl-10 text-[11px]">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleToggleRole(
                            member.user.id,
                            member.role === "admin" ? "member" : "admin"
                          )
                        }
                        className="text-[var(--signal-blue)] hover:underline cursor-pointer"
                      >
                        {member.role === "admin"
                          ? "Dismiss admin"
                          : "Make admin"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveOrLeave(member.user.id)}
                        className="text-red-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Leave Group Button */}
          <button
            type="button"
            disabled={busy}
            onClick={() => handleRemoveOrLeave(currentUserId)}
            className="w-full rounded-xl border border-red-200 bg-[var(--bg-chat)] py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
          >
            Leave group
          </button>
        </div>
      )}
    </aside>
  );
}
