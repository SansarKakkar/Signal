const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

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
 * Typed wrapper around fetch for calling the FastAPI backend.
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `API request failed (${response.status})`);
  }

  return response.json() as Promise<T>;
}

export const getHealth = () => apiFetch<HealthResponse>("/api/health");
export const getSeedSummary = () =>
  apiFetch<SeedSummaryResponse>("/api/debug/seed-summary");
