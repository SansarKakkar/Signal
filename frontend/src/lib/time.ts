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
  const rel = formatRelativeTime(lastSeenAt);
  return `Last seen ${rel}${rel.endsWith("m") || rel.endsWith("h") ? " ago" : ""}`;
}

/**
 * Format message bubble timestamp ("now", "4m", or "5:14 PM") matching Signal Desktop.
 */
export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * Format centered date divider label ("Today", "Yesterday", or full date).
 */
export function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMsgDay = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfMsgDay.getTime()) / 86400000
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Return true if the message contains only 1-8 emojis (rendered large without a bubble).
 */
export function isEmojiOnly(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const withoutEmojis = trimmed
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\s]/gu, "");
  if (withoutEmojis.length > 0) return false;
  const graphemeCount = [...trimmed.replace(/\s+/g, "")].length;
  return graphemeCount > 0 && graphemeCount <= 8;
}
