"use client";

interface AvatarProps {
  name: string;
  color?: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  online?: boolean;
}

const SIZE_MAP = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-20 w-20 text-2xl",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Avatar({
  name,
  color = "#3A76F0",
  imageUrl,
  size = "md",
  online = false,
}: AvatarProps) {
  return (
    <div className="relative inline-flex shrink-0">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={name}
          className={`${SIZE_MAP[size]} rounded-full object-cover border border-black/5`}
        />
      ) : (
        <div
          className={`${SIZE_MAP[size]} flex items-center justify-center rounded-full font-semibold text-white select-none`}
          style={{ backgroundColor: color }}
        >
          {getInitials(name)}
        </div>
      )}
      {online && (
        <span
          title="Online"
          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[var(--bg-chat)]"
        />
      )}
    </div>
  );
}
