/**
 * Format an ISO timestamp in Signal Desktop's compact relative style ("now", "1m", "2h", "Yesterday", or short date).
 */
export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSec < 60) return "now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return date.toLocaleDateString(undefined, { weekday: "short" });
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/**
 * Format presence indicator text for a 1-on-1 conversation header or contact list.
 */
export function formatPresence(isOnline: boolean, lastSeenAt: string | null): string {
  if (isOnline) return "Online";
  if (!lastSeenAt) return "Offline";
  return `Last seen ${formatRelativeTime(lastSeenAt)}${
    formatRelativeTime(lastSeenAt).endsWith("m") ||
    formatRelativeTime(lastSeenAt).endsWith("h")
      ? " ago"
      : ""
  }`;
}
