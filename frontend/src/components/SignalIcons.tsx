export function HamburgerIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className}>
      <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function ChatsIcon({
  active = false,
  className = "h-5 w-5",
}: {
  active?: boolean;
  className?: string;
}) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 3C6.48 3 2 6.92 2 11.75c0 2.46 1.17 4.68 3.05 6.27L4.2 21.1a.6.6 0 0 0 .77.74l3.52-1.15c1.1.33 2.28.51 3.51.51 5.52 0 10-3.92 10-8.75S17.52 3 12 3Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3.5c-5.25 0-9.5 3.7-9.5 8.25 0 2.26 1.06 4.31 2.77 5.8l-.75 2.9 3.12-1.02c1.35.38 2.81.57 4.36.57 5.25 0 9.5-3.7 9.5-8.25S17.25 3.5 12 3.5Z"
      />
    </svg>
  );
}

export function PhoneIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className={className}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5.5 4.5h3.2l1.4 3.7-1.9 1.5a13.2 13.2 0 0 0 6.1 6.1l1.5-1.9 3.7 1.4v3.2a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 4 6.1 1.5 1.5 0 0 1 5.5 4.5Z"
      />
    </svg>
  );
}

export function VideoIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className={className}>
      <rect x="3" y="6.5" width="13" height="11" rx="2.2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m16 10.2 5-2.7v9l-5-2.7v-3.6Z" />
    </svg>
  );
}

export function StoriesIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className={className}>
      <rect x="6" y="4" width="12" height="16" rx="2.5" />
      <path strokeLinecap="round" d="M3.5 7v10M20.5 7v10" />
    </svg>
  );
}

export function ComposeIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={className}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M18.5 3.5a2.12 2.12 0 1 1 3 3L12 16l-4 1 1-4 9.5-9.5Z"
      />
    </svg>
  );
}

export function MoreDotsIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  );
}

export function SearchIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className={className}>
      <circle cx="11" cy="11" r="7" />
      <path strokeLinecap="round" d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function FilterLinesIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className={className}>
      <path strokeLinecap="round" d="M4 7h16M7 12h10M10 17h4" />
    </svg>
  );
}

export function GroupAvatarIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className={className}>
      <circle cx="9" cy="8.5" r="2.75" />
      <path strokeLinecap="round" d="M4.5 17.5c0-2.3 2-3.8 4.5-3.8s4.5 1.5 4.5 3.8" />
      <circle cx="16.2" cy="9.2" r="2.1" />
      <path strokeLinecap="round" d="M15.3 13.8c2 .3 3.7 1.6 3.7 3.7" />
    </svg>
  );
}

export function NoteToSelfIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className={className}>
      <rect x="5" y="4" width="14" height="16" rx="2.5" />
      <path strokeLinecap="round" d="M8.5 9h7M8.5 12.5h7M8.5 16h4.5" />
    </svg>
  );
}

export function VerifiedCheckIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
      <path
        fillRule="evenodd"
        d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm3.53 6.78a.75.75 0 0 0-1.06-1.06L9 10.69 7.53 9.22a.75.75 0 0 0-1.06 1.06l2 2a.75.75 0 0 0 1.06 0l4-4Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function StatusTickIcon({
  status,
  className = "h-4 w-4",
}: {
  status: "sending" | "sent" | "delivered" | "read";
  className?: string;
}) {
  if (status === "sending") {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} className={className}>
        <circle cx="10" cy="10" r="7.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 6.2V10l2.4 1.6" />
      </svg>
    );
  }
  if (status === "sent") {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} className={className}>
        <circle cx="10" cy="10" r="7.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m7 10.3 2 2 4-4.2" />
      </svg>
    );
  }
  if (status === "delivered") {
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.4} className={className}>
        <circle cx="10" cy="10" r="7.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m5.8 10.3 1.9 1.9 3.6-3.8M9.8 12.2l3.8-3.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
      <path d="M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm4.1 6.3-4.2 4.3a.65.65 0 0 1-.92 0l-1.9-1.9a.65.65 0 1 1 .92-.92l1.44 1.44 3.74-3.84a.65.65 0 0 1 .92.92Z" />
    </svg>
  );
}

export function LockIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path strokeLinecap="round" d="M8 11V7.5a4 4 0 1 1 8 0V11" />
    </svg>
  );
}

export function SendingClockIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} className={className}>
      <circle cx="10" cy="10" r="7.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 6.2V10l2.4 1.6" />
    </svg>
  );
}

export function EmojiSmileyIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" d="M8.5 14.5a4.2 4.2 0 0 0 7 0" />
      <circle cx="9.2" cy="9.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="9.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function MicrophoneIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={className}>
      <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
      <path strokeLinecap="round" d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-3 0h6" />
    </svg>
  );
}

export function PlusIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} className={className}>
      <path strokeLinecap="round" d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function SendArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M3.4 20.4 20.85 12.92a1 1 0 0 0 0-1.84L3.4 3.6a.993.993 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91Z" />
    </svg>
  );
}

export function ReplyArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 14 4 9l5-5" />
      <path strokeLinecap="round" d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v1.5" />
    </svg>
  );
}

export function HeartReactionIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" d="M8.5 14a4 4 0 0 0 7 0" />
      <circle cx="9.2" cy="9.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="9.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TimerIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={className}>
      <circle cx="12" cy="13" r="8" />
      <path strokeLinecap="round" d="M12 9v4l2.5 1.5M9.5 3h5" />
    </svg>
  );
}

export function BackArrowIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  );
}

export function FileAttachmentIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className={className}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v5h5" />
    </svg>
  );
}
