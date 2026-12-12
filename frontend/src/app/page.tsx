"use client";

import { OnboardingFlow } from "@/components/OnboardingFlow";
import { SignalShell } from "@/components/SignalShell";
import { useAuth } from "@/context/AuthContext";

export default function HomePage() {
  const { user, loading } = useAuth();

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

  return <SignalShell />;
}
