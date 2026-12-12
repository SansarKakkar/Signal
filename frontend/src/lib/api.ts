import type {
  AuthTokenResponse,
  OtpRequestResponse,
  ProfileUpdatePayload,
  User,
} from "@/types/auth";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export const TOKEN_STORAGE_KEY = "signal_access_token";

export interface HealthResponse {
  status: string;
  service: string;
}

export interface SeedSummaryResponse {
  users: number;
  contacts: number;
  conversations: number;
  messages: number;
}

/**
 * Typed wrapper around fetch that attaches the stored Bearer JWT when present.
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  explicitToken?: string | null
): Promise<T> {
  const token =
    explicitToken !== undefined
      ? explicitToken
      : typeof window !== "undefined"
        ? localStorage.getItem(TOKEN_STORAGE_KEY)
        : null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `API request failed (${response.status})`;
    try {
      const data = (await response.json()) as { detail?: string };
      if (data.detail) message = data.detail;
    } catch {
      const text = await response.text();
      if (text) message = text;
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export const getHealth = () => apiFetch<HealthResponse>("/api/health");
export const getSeedSummary = () =>
  apiFetch<SeedSummaryResponse>("/api/debug/seed-summary");

// Auth endpoints
export const requestOtp = (identifier: string) =>
  apiFetch<OtpRequestResponse>("/api/auth/request-otp", {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });

export const verifyOtp = (
  identifier: string,
  otp: string,
  displayName?: string
) =>
  apiFetch<AuthTokenResponse>("/api/auth/verify-otp", {
    method: "POST",
    body: JSON.stringify({
      identifier,
      otp,
      display_name: displayName || undefined,
    }),
  });

export const getDemoUsers = () => apiFetch<User[]>("/api/auth/demo-users");

export const demoLogin = (userId: string) =>
  apiFetch<AuthTokenResponse>("/api/auth/demo-login", {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });

export const getMe = (token?: string) =>
  apiFetch<User>("/api/auth/me", {}, token);

export const updateProfile = (payload: ProfileUpdatePayload) =>
  apiFetch<User>("/api/auth/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });

export const logoutApi = () =>
  apiFetch<{ status: string }>("/api/auth/logout", {
    method: "POST",
  });
