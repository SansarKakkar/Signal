"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import { useAuth } from "@/context/AuthContext";
import { updateProfile } from "@/lib/api";

export default function HomePage() {
  const { user, loading, setUser, signOut } = useAuth();

  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [about, setAbout] = useState("");
  const [username, setUsername] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name);
      setAbout(user.about);
      setUsername(user.username ?? "");
    }
  }, [user]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-sidebar)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-xl bg-[var(--signal-blue)]" />
          <p className="text-xs text-[var(--text-secondary)]">
            Restoring Signal session...
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return <OnboardingFlow />;
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await updateProfile({
        display_name: displayName.trim(),
        about: about.trim(),
        username: username.trim() || undefined,
      });
      setUser(updated);
      setEditing(false);
      setFeedback("Profile updated.");
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Could not update profile."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-sidebar)] p-6">
      <section className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
            Session Active
          </span>
          <button
            type="button"
            onClick={signOut}
            className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
          >
            Log out
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center text-center">
          <Avatar
            name={user.display_name}
            color={user.avatar_color}
            imageUrl={user.avatar_url}
            size="xl"
            online={user.is_online}
          />
          <h1 className="mt-3 text-lg font-semibold text-[var(--text-primary)]">
            {user.display_name}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {user.phone_number}
            {user.username ? ` · @${user.username}` : ""}
          </p>
        </div>

        {feedback && (
          <div className="mt-4 rounded-xl bg-[var(--bg-sidebar)] px-3 py-2 text-center text-xs text-[var(--text-primary)]">
            {feedback}
          </div>
        )}

        {!editing ? (
          <div className="mt-5 space-y-2 rounded-2xl bg-[var(--bg-sidebar)] p-4 text-sm">
            <div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                About
              </div>
              <div className="text-[var(--text-primary)]">
                {user.about || "—"}
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">
                Ready for Feature 3 (3-Pane Chat Shell)
              </span>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="text-xs font-medium text-[var(--signal-blue)] hover:underline cursor-pointer"
              >
                Edit profile
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="mt-5 space-y-3">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Display name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3 py-2 text-sm outline-none focus:border-[var(--signal-blue)]"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                About
              </label>
              <input
                type="text"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3 py-2 text-sm outline-none focus:border-[var(--signal-blue)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="optional"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3 py-2 text-sm outline-none focus:border-[var(--signal-blue)]"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="flex-1 rounded-full border border-[var(--border-hairline)] py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-full bg-[var(--signal-blue)] py-2 text-xs font-medium text-white cursor-pointer"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
