"use client";

import { Avatar } from "@/components/Avatar";
import {
  ChatsIcon,
  HamburgerIcon,
  PhoneIcon,
  StoriesIcon,
} from "@/components/SignalIcons";
import type { User } from "@/types/auth";

export type RailTab = "chats" | "calls" | "stories" | "settings";

interface LeftRailProps {
  user: User;
  activeTab: RailTab;
  totalUnread: number;
  onSelectTab: (tab: RailTab) => void;
  onToggleSidebar: () => void;
}

export function LeftRail({
  user,
  activeTab,
  totalUnread,
  onSelectTab,
  onToggleSidebar,
}: LeftRailProps) {
  return (
    <aside className="flex w-[60px] shrink-0 flex-col items-center justify-between border-r border-[var(--border-hairline)] bg-[var(--bg-rail)] py-3 select-none">
      {/* Top Hamburger + Primary Navigation */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          title="Toggle chat list"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <HamburgerIcon className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("chats")}
          title="Chats"
          className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer ${
            activeTab === "chats"
              ? "bg-[var(--bg-active-chat)] text-[var(--text-primary)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <ChatsIcon active={activeTab === "chats"} className="h-5 w-5" />
          {totalUnread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--signal-blue)] px-1 text-[10px] font-semibold text-white">
              {totalUnread > 99 ? "99+" : totalUnread}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("calls")}
          title="Calls"
          className={`flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer ${
            activeTab === "calls"
              ? "bg-[var(--bg-active-chat)] text-[var(--text-primary)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <PhoneIcon className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("stories")}
          title="Stories"
          className={`flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer ${
            activeTab === "stories"
              ? "bg-[var(--bg-active-chat)] text-[var(--text-primary)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <StoriesIcon className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Profile / Settings Trigger */}
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectTab("settings")}
          title={`${user.display_name} — Account & Settings`}
          className={`rounded-full p-0.5 transition cursor-pointer ${
            activeTab === "settings"
              ? "ring-2 ring-[var(--signal-blue)]"
              : "hover:opacity-90"
          }`}
        >
          <Avatar
            name={user.display_name}
            color={user.avatar_color}
            imageUrl={user.avatar_url}
            size="sm"
          />
        </button>
      </div>
    </aside>
  );
}
