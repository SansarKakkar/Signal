"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { LockIcon } from "@/components/SignalIcons";
import { useAuth } from "@/context/AuthContext";
import {
  type NotificationPreview,
  type ThemeMode,
  useSettings,
} from "@/context/SettingsContext";
import { updateProfile } from "@/lib/api";

type SettingsSection =
  | "profile"
  | "account"
  | "donate"
  | "general"
  | "appearance"
  | "chats"
  | "calls"
  | "notifications"
  | "privacy"
  | "data"
  | "backups";

const AVATAR_SWATCHES = [
  "#3A76F0",
  "#7C5CFC",
  "#0E9F6E",
  "#E02424",
  "#D97706",
  "#0891B2",
];

const NAV_ITEMS: {
  id: SettingsSection;
  label: string;
  dividerAfter?: boolean;
}[] = [
  { id: "account", label: "Account" },
  { id: "donate", label: "Donate to Signal", dividerAfter: true },
  { id: "general", label: "General" },
  { id: "appearance", label: "Appearance" },
  { id: "chats", label: "Chats" },
  { id: "calls", label: "Calls" },
  { id: "notifications", label: "Notifications" },
  { id: "privacy", label: "Privacy" },
  { id: "data", label: "Data usage" },
  { id: "backups", label: "Backups" },
];

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-[var(--text-secondary)]">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
          checked ? "bg-[var(--signal-blue)]" : "bg-black/20 dark:bg-white/20"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsPane({ onBackToChats }: { onBackToChats: () => void }) {
  const { user, setUser, signOut } = useAuth();
  const { settings, updateSettings } = useSettings();

  const [section, setSection] = useState<SettingsSection>("profile");
  const [displayName, setDisplayName] = useState(user?.display_name ?? "");
  const [about, setAbout] = useState(user?.about ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [avatarColor, setAvatarColor] = useState(
    user?.avatar_color ?? AVATAR_SWATCHES[0]
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user?.avatar_url ?? null
  );
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.display_name);
    setAbout(user.about);
    setUsername(user.username ?? "");
    setAvatarColor(user.avatar_color);
    setAvatarUrl(user.avatar_url);
  }, [user]);

  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(() => setFeedback(null), 2500);
    return () => clearTimeout(id);
  }, [feedback]);

  if (!user) return null;

  async function saveProfileChanges(e?: React.FormEvent) {
    e?.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await updateProfile({
        display_name: displayName.trim(),
        about: about.trim(),
        username: username.trim(),
        avatar_color: avatarColor,
        avatar_url: avatarUrl,
      });
      setUser(updated);
      setFeedback("Profile saved");
      setShowPhotoOptions(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  function handleAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="flex flex-1 min-h-0 min-w-0">
      {/* Left Settings Sidebar (matches Signal Desktop screenshot 3) */}
      <aside className="flex w-[310px] shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)] p-3">
        <div className="flex items-center justify-between px-2 pb-3 pt-1">
          <h2 className="text-[20px] font-semibold tracking-tight">Settings</h2>
          <button
            type="button"
            onClick={onBackToChats}
            className="text-xs font-medium text-[var(--signal-blue)] hover:underline cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* User Profile Summary Card */}
        <button
          type="button"
          onClick={() => setSection("profile")}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
            section === "profile"
              ? "bg-[var(--bg-active-chat)]"
              : "hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Avatar
            name={user.display_name}
            color={user.avatar_color}
            imageUrl={user.avatar_url}
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold">
              {user.display_name}
            </div>
            <div className="truncate text-xs text-[var(--text-secondary)]">
              {user.phone_number}
            </div>
          </div>
        </button>

        {/* Settings Categories */}
        <nav className="mt-3 flex-1 overflow-y-auto space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[14px] transition cursor-pointer ${
                  section === item.id
                    ? "bg-[var(--bg-active-chat)] font-medium"
                    : "hover:bg-[var(--bg-hover)]"
                }`}
              >
                <span>{item.label}</span>
              </button>
              {item.dividerAfter && (
                <div className="my-2 border-t border-[var(--border-hairline)]" />
              )}
            </div>
          ))}
        </nav>
      </aside>

      {/* Right Settings Content Area */}
      <section className="flex-1 overflow-y-auto bg-[var(--bg-chat)] px-8 py-8">
        <div className="mx-auto max-w-lg">
          {section === "profile" && (
            <form onSubmit={saveProfileChanges} className="space-y-5">
              <h3 className="text-center text-base font-semibold">Profile</h3>

              <div className="flex flex-col items-center gap-2.5">
                <Avatar
                  name={displayName || user.display_name}
                  color={avatarColor}
                  imageUrl={avatarUrl}
                  size="xl"
                />
                <button
                  type="button"
                  onClick={() => setShowPhotoOptions((prev) => !prev)}
                  className="rounded-full bg-[var(--bg-input)] px-3.5 py-1 text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Edit photo
                </button>

                {showPhotoOptions && (
                  <div className="mt-1 flex flex-col items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] p-3">
                    <div className="flex items-center gap-2">
                      {AVATAR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => {
                            setAvatarUrl(null);
                            setAvatarColor(swatch);
                          }}
                          className={`h-6 w-6 rounded-full cursor-pointer ${
                            avatarColor === swatch && !avatarUrl
                              ? "ring-2 ring-offset-2 ring-[var(--signal-blue)]"
                              : ""
                          }`}
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                    </div>
                    <label className="text-xs font-medium text-[var(--signal-blue)] hover:underline cursor-pointer">
                      Upload custom photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}
              {feedback && (
                <div className="rounded-xl bg-emerald-500/10 px-3.5 py-2 text-center text-xs font-medium text-emerald-600">
                  {feedback}
                </div>
              )}

              {/* Name & About Card (matches screenshot 3) */}
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] divide-y divide-[var(--border-hairline)]">
                <label className="flex items-center gap-3 px-4 py-3">
                  <span className="text-sm text-[var(--text-secondary)]">👤</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Display name"
                    className="flex-1 bg-transparent text-sm outline-none"
                    required
                  />
                </label>
                <label className="flex items-center gap-3 px-4 py-3">
                  <span className="text-sm text-[var(--text-secondary)]">✏️</span>
                  <input
                    type="text"
                    value={about}
                    onChange={(e) => setAbout(e.target.value)}
                    placeholder="About"
                    className="flex-1 bg-transparent text-sm outline-none"
                  />
                </label>
              </div>
              <p className="px-1 text-xs text-[var(--text-secondary)]">
                Your profile and changes will be visible to people you message,
                contacts and groups.
              </p>

              {/* Username Card */}
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)]">
                <label className="flex items-center gap-3 px-4 py-3">
                  <span className="text-sm font-semibold text-[var(--text-secondary)]">
                    @
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username"
                    className="flex-1 bg-transparent text-sm outline-none"
                  />
                </label>
              </div>
              <p className="px-1 text-xs text-[var(--text-secondary)]">
                People can now message you using your optional username so you
                don&apos;t have to give out your phone number.
              </p>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[var(--signal-blue)] px-6 py-2 text-xs font-medium text-white hover:bg-[var(--signal-blue-hover)] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          )}

          {section === "appearance" && (
            <div className="space-y-5">
              <h3 className="text-center text-base font-semibold">Appearance</h3>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Theme
                </div>
                {(
                  [
                    {
                      id: "light",
                      title: "Light",
                      desc: "Classic clean Signal light workspace",
                    },
                    {
                      id: "dark",
                      title: "Dark",
                      desc: "Low-glare dark interface for night use",
                    },
                    {
                      id: "system",
                      title: "System",
                      desc: "Automatically match your OS appearance",
                    },
                  ] as { id: ThemeMode; title: string; desc: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateSettings({ theme: opt.id })}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left transition cursor-pointer ${
                      settings.theme === opt.id
                        ? "bg-[var(--signal-blue)]/10 ring-1 ring-[var(--signal-blue)]"
                        : "hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium">{opt.title}</div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {opt.desc}
                      </div>
                    </div>
                    <span
                      className={`h-4 w-4 rounded-full border-2 ${
                        settings.theme === opt.id
                          ? "border-[var(--signal-blue)] bg-[var(--signal-blue)]"
                          : "border-[var(--text-secondary)]"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {section === "notifications" && (
            <div className="space-y-5">
              <h3 className="text-center text-base font-semibold">
                Notifications
              </h3>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] divide-y divide-[var(--border-hairline)]">
                <ToggleRow
                  label="In-app message notifications"
                  description="Show toast alerts when messages arrive in other chats"
                  checked={settings.notificationsEnabled}
                  onChange={(val) =>
                    updateSettings({ notificationsEnabled: val })
                  }
                />
                <div className="px-4 py-3.5 space-y-2">
                  <div className="text-sm font-medium">Notification content</div>
                  <div className="flex gap-2">
                    {(
                      [
                        { id: "full", label: "Name & message" },
                        { id: "name", label: "Name only" },
                        { id: "none", label: "No name or message" },
                      ] as { id: NotificationPreview; label: string }[]
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          updateSettings({ notificationPreview: mode.id })
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          settings.notificationPreview === mode.id
                            ? "bg-[var(--signal-blue)] text-white"
                            : "bg-[var(--bg-input)] text-[var(--text-primary)]"
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {section === "privacy" && (
            <div className="space-y-5">
              <h3 className="text-center text-base font-semibold">Privacy</h3>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] divide-y divide-[var(--border-hairline)]">
                <ToggleRow
                  label="Read receipts"
                  description="If turned off, you won't send read receipts to others"
                  checked={settings.readReceipts}
                  onChange={(val) => updateSettings({ readReceipts: val })}
                />
                <ToggleRow
                  label="Typing indicators"
                  description="Show and share when messages are being typed"
                  checked={settings.typingIndicators}
                  onChange={(val) => updateSettings({ typingIndicators: val })}
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] p-4 flex items-start gap-3">
                <LockIcon className="h-5 w-5 shrink-0 text-[var(--signal-blue)] mt-0.5" />
                <div>
                  <div className="text-sm font-medium">
                    End-to-End Encryption (Simulated)
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Messages in this assignment clone simulate Signal&apos;s E2EE
                    safety numbers. Open any 1:1 chat identity card to inspect
                    and verify safety numbers.
                  </p>
                </div>
              </div>
            </div>
          )}

          {section === "account" && (
            <div className="space-y-5">
              <h3 className="text-center text-base font-semibold">Account</h3>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] divide-y divide-[var(--border-hairline)] text-sm">
                <div className="flex justify-between px-4 py-3.5">
                  <span className="text-[var(--text-secondary)]">Phone</span>
                  <span className="font-medium">{user.phone_number}</span>
                </div>
                <div className="flex justify-between px-4 py-3.5">
                  <span className="text-[var(--text-secondary)]">Username</span>
                  <span className="font-medium">
                    {user.username ? `@${user.username}` : "Not set"}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-3.5">
                  <span className="text-[var(--text-secondary)]">
                    Linked devices
                  </span>
                  <span className="rounded-full bg-[var(--bg-input)] px-2.5 py-0.5 text-xs text-[var(--text-secondary)]">
                    Coming Soon
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={signOut}
                className="w-full rounded-2xl border border-red-200 bg-[var(--bg-surface-card)] py-3 text-sm font-semibold text-red-600 hover:bg-red-500/10 cursor-pointer"
              >
                Log out of Signal
              </button>
            </div>
          )}

          {["donate", "general", "chats", "calls", "data", "backups"].includes(
            section
          ) && (
            <div className="space-y-5">
              <h3 className="text-center text-base font-semibold capitalize">
                {section === "donate"
                  ? "Donate to Signal"
                  : section === "data"
                    ? "Data usage"
                    : section}
              </h3>
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] p-6 text-center space-y-2">
                <span className="inline-block rounded-full bg-[var(--signal-blue)]/10 px-3 py-1 text-xs font-medium text-[var(--signal-blue)]">
                  Coming Soon
                </span>
                <p className="text-sm font-medium pt-1">
                  {section === "calls" && "Voice & Video Call Settings"}
                  {section === "backups" && "Encrypted Local Backups"}
                  {section === "data" && "Media Auto-Download Controls"}
                  {section === "chats" && "Chat Preferences & Link Previews"}
                  {section === "general" && "Startup & System Preferences"}
                  {section === "donate" && "Support Signal Technology Foundation"}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  This section is included as a Signal Desktop placeholder for
                  the fullstack assignment.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
