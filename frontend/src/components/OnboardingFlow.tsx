"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/context/AuthContext";
import {
  demoLogin,
  getDemoUsers,
  requestOtp,
  updateProfile,
  verifyOtp,
} from "@/lib/api";
import type { User } from "@/types/auth";

type Step = "identifier" | "otp" | "profile";

const AVATAR_SWATCHES = [
  "#3A76F0",
  "#7C5CFC",
  "#0E9F6E",
  "#E02424",
  "#D97706",
  "#0891B2",
];

export function OnboardingFlow() {
  const { setSession } = useAuth();

  const [step, setStep] = useState<Step>("identifier");
  const [identifier, setIdentifier] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);
  const [otpHint, setOtpHint] = useState("123456");
  const [otp, setOtp] = useState("");
  const [pendingToken, setPendingToken] = useState<string | null>(null);

  // Profile step state (used after new-user registration)
  const [displayName, setDisplayName] = useState("");
  const [about, setAbout] = useState("Hey there! I am using Signal.");
  const [username, setUsername] = useState("");
  const [avatarColor, setAvatarColor] = useState(AVATAR_SWATCHES[0]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDemoUsers()
      .then(setDemoUsers)
      .catch(() => setDemoUsers([]));
  }, []);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await requestOtp(identifier);
      setIsNewUser(res.is_new_user);
      setOtpHint(res.mock_otp_hint);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!otp.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp(identifier, otp);
      if (res.is_new_user) {
        setPendingToken(res.access_token);
        setDisplayName(res.user.display_name);
        setUsername(res.user.username ?? "");
        setAvatarColor(res.user.avatar_color);
        setStep("profile");
      } else {
        setSession(res.access_token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await updateProfile(
        {
          display_name: displayName.trim(),
          about: about.trim(),
          username: username.trim() || undefined,
          avatar_color: avatarColor,
          avatar_url: avatarUrl,
        },
        pendingToken ?? undefined
      );
      if (pendingToken) {
        setSession(pendingToken, updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoLogin(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await demoLogin(userId);
      setSession(res.access_token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo sign-in failed.");
    } finally {
      setBusy(false);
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
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-sidebar)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] p-7 shadow-sm">
        {/* Signal Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--signal-blue)] text-white shadow-sm">
            <svg
              viewBox="0 0 24 24"
              className="h-8 w-8 fill-current"
              aria-hidden="true"
            >
              <path d="M12 2a10 10 0 0 0-8.68 14.95L2.3 21.1a.75.75 0 0 0 .92.92l4.15-1.02A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.05-1.1l-.44-.26-2.54.62.62-2.54-.26-.44A8 8 0 1 1 12 20Z" />
            </svg>
          </div>
          <h1 className="mt-4 text-xl font-semibold text-[var(--text-primary)]">
            {step === "identifier" && "Sign in to Signal"}
            {step === "otp" && "Enter verification code"}
            {step === "profile" && "Set up your profile"}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {step === "identifier" &&
              "Enter your phone number or @username to register or sign in."}
            {step === "otp" &&
              `${isNewUser ? "Creating new account for" : "Welcome back,"} ${identifier}`}
            {step === "profile" &&
              "Your profile and changes will be visible to people you message, contacts and groups."}
          </p>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Step 1: Phone number or username */}
        {step === "identifier" && (
          <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Phone number or username
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="+91 94167 27720 or @sansar"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--signal-blue)]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[var(--signal-blue)] py-2.5 text-sm font-medium text-white transition hover:bg-[var(--signal-blue-hover)] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Continuing..." : "Continue"}
            </button>

            {demoUsers.length > 0 && (
              <div className="pt-4 border-t border-[var(--border-hairline)]">
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-secondary)] mb-2.5">
                  Quick Demo Accounts
                </p>
                <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto">
                  {demoUsers.map((demo) => (
                    <button
                      key={demo.id}
                      type="button"
                      disabled={busy}
                      onClick={() => handleDemoLogin(demo.id)}
                      className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Avatar
                        name={demo.display_name}
                        color={demo.avatar_color}
                        imageUrl={demo.avatar_url}
                        size="sm"
                        online={demo.is_online}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {demo.display_name}
                        </div>
                        <div className="truncate text-xs text-[var(--text-secondary)]">
                          {demo.phone_number}
                          {demo.username ? ` · @${demo.username}` : ""}
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[var(--signal-blue)]">
                        Sign in
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}

        {/* Step 2: Mock OTP Verification */}
        {step === "otp" && (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <div className="rounded-xl bg-[var(--bg-sidebar)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
              Mock verification enabled — enter code{" "}
              <button
                type="button"
                onClick={() => setOtp(otpHint)}
                className="font-semibold text-[var(--signal-blue)] underline cursor-pointer"
              >
                {otpHint}
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                6-digit code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3.5 py-2.5 text-center text-lg tracking-[0.35em] font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--signal-blue)]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[var(--signal-blue)] py-2.5 text-sm font-medium text-white transition hover:bg-[var(--signal-blue-hover)] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Verifying..." : "Verify"}
            </button>

            <button
              type="button"
              onClick={() => {
                setOtp("");
                setError(null);
                setStep("identifier");
              }}
              className="w-full text-center text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Use a different phone number or username
            </button>
          </form>
        )}

        {/* Step 3: Profile Setup */}
        {step === "profile" && (
          <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
            <div className="flex flex-col items-center gap-2">
              <Avatar
                name={displayName || "?"}
                color={avatarColor}
                imageUrl={avatarUrl}
                size="xl"
              />
              <label className="rounded-full bg-[var(--bg-input)] px-3 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer">
                Edit photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarFile}
                  className="hidden"
                />
              </label>
              <div className="flex items-center gap-2 pt-1">
                {AVATAR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => {
                      setAvatarUrl(null);
                      setAvatarColor(swatch);
                    }}
                    className={`h-5 w-5 rounded-full cursor-pointer ${
                      avatarColor === swatch && !avatarUrl
                        ? "ring-2 ring-offset-2 ring-[var(--signal-blue)]"
                        : ""
                    }`}
                    style={{ backgroundColor: swatch }}
                    aria-label={`Select color ${swatch}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Display name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--signal-blue)]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                About
              </label>
              <input
                type="text"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Available"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--signal-blue)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Username (optional)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--signal-blue)]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[var(--signal-blue)] py-2.5 text-sm font-medium text-white transition hover:bg-[var(--signal-blue-hover)] disabled:opacity-50 cursor-pointer"
            >
              {busy ? "Saving..." : "Finish Setup"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
