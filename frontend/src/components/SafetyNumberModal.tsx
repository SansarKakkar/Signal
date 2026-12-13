"use client";

import { useMemo } from "react";
import { Avatar } from "@/components/Avatar";
import { LockIcon, VerifiedCheckIcon } from "@/components/SignalIcons";
import type { User } from "@/types/auth";

interface SafetyNumberModalProps {
  currentUserId: string;
  otherUser: User;
  isVerified: boolean;
  onToggleVerified: () => void;
  onClose: () => void;
}

/**
 * Derive a deterministic 60-digit (12 x 5-digit) simulated Signal safety number
 * from the sorted pair of user IDs so both participants see the identical fingerprint.
 */
function generateSafetyNumber(idA: string, idB: string): string[] {
  const pair = [idA, idB].sort().join(":");
  const blocks: string[] = [];
  let seed = 2166136261;
  for (let b = 0; b < 12; b++) {
    for (let i = 0; i < pair.length; i++) {
      seed ^= pair.charCodeAt(i) + b * 31;
      seed = Math.imul(seed, 16777619) >>> 0;
    }
    blocks.push(String(seed % 100000).padStart(5, "0"));
  }
  return blocks;
}

export function SafetyNumberModal({
  currentUserId,
  otherUser,
  isVerified,
  onToggleVerified,
  onClose,
}: SafetyNumberModalProps) {
  const blocks = useMemo(
    () => generateSafetyNumber(currentUserId, otherUser.id),
    [currentUserId, otherUser.id]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] p-6 shadow-xl text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <LockIcon className="h-3.5 w-3.5 text-[var(--signal-blue)]" />
            Simulated E2EE
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col items-center">
          <Avatar
            name={otherUser.display_name}
            color={otherUser.avatar_color}
            imageUrl={otherUser.avatar_url}
            size="lg"
          />
          <h3 className="mt-3 text-base font-semibold">
            Verify {otherUser.display_name}
          </h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Compare these safety numbers with {otherUser.display_name} to
            confirm end-to-end encryption (simulated).
          </p>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface-card)] p-4 font-mono text-sm tracking-wider">
          {blocks.map((block, idx) => (
            <span key={idx}>{block}</span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs">
          {isVerified ? (
            <span className="flex items-center gap-1 font-medium text-emerald-600">
              <VerifiedCheckIcon className="h-4 w-4" />
              Marked as verified
            </span>
          ) : (
            <span className="text-[var(--text-secondary)]">Not verified</span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleVerified}
          className={`mt-4 w-full rounded-full py-2.5 text-xs font-semibold transition cursor-pointer ${
            isVerified
              ? "border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              : "bg-[var(--signal-blue)] text-white hover:bg-[var(--signal-blue-hover)]"
          }`}
        >
          {isVerified ? "Clear verification" : "Mark as verified"}
        </button>
      </div>
    </div>
  );
}
