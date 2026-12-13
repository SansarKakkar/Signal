"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ThemeMode = "system" | "light" | "dark";
export type NotificationPreview = "full" | "name" | "none";

export interface AppSettings {
  theme: ThemeMode;
  notificationsEnabled: boolean;
  notificationPreview: NotificationPreview;
  readReceipts: boolean;
  typingIndicators: boolean;
  verifiedUserIds: string[];
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: "light",
  notificationsEnabled: true,
  notificationPreview: "full",
  readReceipts: true,
  typingIndicators: true,
  verifiedUserIds: [],
};

const SETTINGS_STORAGE_KEY = "signal_app_settings";

interface SettingsContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleUserVerified: (userId: string) => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(
  undefined
);

function applyThemeClass(theme: ThemeMode) {
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
    return;
  }
  if (theme === "light") {
    root.classList.remove("dark");
    return;
  }
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  root.classList.toggle("dark", prefersDark);
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        const merged = { ...DEFAULT_SETTINGS, ...parsed };
        setSettings(merged);
        applyThemeClass(merged.theme);
        return;
      }
    } catch {
      // Fallback to default settings if localStorage is malformed.
    }
    applyThemeClass(DEFAULT_SETTINGS.theme);
  }, []);

  useEffect(() => {
    applyThemeClass(settings.theme);
    if (settings.theme !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyThemeClass("system");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [settings.theme]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues.
      }
      return next;
    });
  }, []);

  const toggleUserVerified = useCallback((userId: string) => {
    setSettings((prev) => {
      const exists = prev.verifiedUserIds.includes(userId);
      const nextIds = exists
        ? prev.verifiedUserIds.filter((id) => id !== userId)
        : [...prev.verifiedUserIds, userId];
      const next = { ...prev, verifiedUserIds: nextIds };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues.
      }
      return next;
    });
  }, []);

  return (
    <SettingsContext.Provider
      value={{ settings, updateSettings, toggleUserVerified }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used inside SettingsProvider");
  }
  return ctx;
}
