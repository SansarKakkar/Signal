"use client";

import { useEffect, useState } from "react";
import {
  getHealth,
  getSeedSummary,
  type HealthResponse,
  type SeedSummaryResponse,
} from "@/lib/api";

export default function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [summary, setSummary] = useState<SeedSummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getHealth(), getSeedSummary()])
      .then(([healthData, seedData]) => {
        setHealth(healthData);
        setSummary(seedData);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Backend unreachable");
      });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-sidebar)] p-6">
      <section className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-chat)] p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--signal-blue)] text-white font-semibold text-lg">
            S
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              Signal Clone
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Feature 1: Foundation, SQLite Schema &amp; Seed Data
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3 rounded-xl bg-[var(--bg-sidebar)] p-4 text-sm">
          {error ? (
            <p className="text-red-600">
              Backend offline ({error}). Start FastAPI with{" "}
              <code className="rounded bg-black/5 px-1 py-0.5 text-xs">
                uvicorn app.main:app --reload
              </code>
            </p>
          ) : !health || !summary ? (
            <p className="text-[var(--text-secondary)]">
              Connecting to FastAPI &amp; SQLite...
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">API Status</span>
                <span className="font-medium text-emerald-600">
                  {health.status.toUpperCase()} ({health.service})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">Users</div>
                  <div className="font-semibold">{summary.users}</div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">Contacts</div>
                  <div className="font-semibold">{summary.contacts}</div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Conversations
                  </div>
                  <div className="font-semibold">{summary.conversations}</div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">Messages</div>
                  <div className="font-semibold">{summary.messages}</div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
