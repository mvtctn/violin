/** Bộ icon vector nét mảnh (24×24) thay cho emoji, đồng nhất trên mọi thiết bị. */
const P: Record<string, React.ReactNode> = {
  violin: (
    <>
      <path d="M12 2v7" />
      <circle cx="12" cy="2.8" r="1.2" />
      <path d="M12 9c-2.6 0-4 1.2-4 3 0 1 .8 1.6.8 2.2S7 16 7 17.6C7 20 9.2 22 12 22s5-2 5-4.4c0-1.6-1.8-1.8-1.8-3.4S16 13 16 12c0-1.8-1.4-3-4-3Z" />
      <path d="M10.2 16.4h3.6M10 14.4c.4.6.4 1.4 0 2M14 14.4c-.4.6-.4 1.4 0 2" />
    </>
  ),
  posture: (
    <>
      <circle cx="12" cy="4.5" r="2.3" />
      <path d="M8 21v-6l-2-4 3-3h6l3 3-2 4v6" />
      <path d="M15 8l5-3" />
    </>
  ),
  bow: (
    <>
      <path d="M3 20 19 4" />
      <path d="M4.5 21 21 4.5" opacity=".55" />
      <path d="M16.5 4.5l3 3-2 2-3-3z" />
    </>
  ),
  tuner: (
    <>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="M12 16l4-5" />
      <circle cx="12" cy="16" r="1.4" />
      <path d="M4 20h16" />
    </>
  ),
  note: (
    <>
      <path d="M9 18V5l10-2v13" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
    </>
  ),
  updown: (
    <>
      <path d="M8 3v18M4 7l4-4 4 4" />
      <path d="M16 21V3M12 17l4 4 4-4" />
    </>
  ),
  metronome: (
    <>
      <path d="M8 3h8l3 18H5z" />
      <path d="M12 17l5-11" />
      <path d="M7 15h10" />
    </>
  ),
  cross: (
    <>
      <path d="M4 6h4l8 12h4M4 18h4l8-12h4" />
      <path d="M18 4l2 2-2 2M18 16l2 2-2 2" />
    </>
  ),
  finger: (
    <>
      <path d="M8 13V5a1.5 1.5 0 0 1 3 0v6" />
      <path d="M11 11V9.5a1.5 1.5 0 0 1 3 0V12M14 11a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a5 5 0 0 1-4.5-3L4 14.5a1.5 1.5 0 0 1 2.6-1.5L8 15" />
    </>
  ),
  scale: (
    <>
      <path d="M3 6h18M3 10h18M3 14h18M3 18h18" opacity=".45" />
      <circle cx="6" cy="18" r="1.6" fill="currentColor" />
      <circle cx="10" cy="15" r="1.6" fill="currentColor" />
      <circle cx="14" cy="11" r="1.6" fill="currentColor" />
      <circle cx="18" cy="7" r="1.6" fill="currentColor" />
    </>
  ),
  book: (
    <>
      <path d="M3 5c3-1.5 6-1.5 9 0v15c-3-1.5-6-1.5-9 0z" />
      <path d="M21 5c-3-1.5-6-1.5-9 0v15c3-1.5 6-1.5 9 0z" />
    </>
  ),
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  lamb: (
    <>
      <path d="M6 14a3 3 0 0 1 1-5.6 3 3 0 0 1 5-1.4 3 3 0 0 1 5 1.6 3 3 0 0 1 .5 5.4H6z" />
      <path d="M8 14v4M15 14v4" />
      <circle cx="18.5" cy="9" r="1.8" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
    </>
  ),
  wave: <path d="M2 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0 2 2 2 2" />,
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </>
  ),
  camera: (
    <>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  sheet: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h6" />
    </>
  ),
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  award: (
    <>
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </>
  ),
  crown: (
    <>
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
      <path d="M5 19h14" />
    </>
  ),
  columns: (
    <>
      <path d="M3 9l9-5 9 5" />
      <path d="M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18" />
    </>
  ),
  sail: (
    <>
      <path d="M12 3v14M12 4l7 11h-7M12 6L6 15h6" />
      <path d="M3 18c3 2 15 2 18 0" />
    </>
  ),
  home: (
    <>
      <path d="M3 11l9-7 9 7" />
      <path d="M5 10v10h14V10" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  map: (
    <>
      <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  piano: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="M7.5 5v14M12 5v14M16.5 5v14" />
      <path d="M6 5v8M10 5v8M14.5 5v8M19 5v8" strokeWidth="2.6" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <path d="M8 14h3v3H8z" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <path d="M8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M9 17h6" />
    </>
  ),
  flame: <path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 4 1-2 1-5 1-8z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 3" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4h12l-2 4 2 4H5" />
    </>
  ),
  check: <path d="M4 12l5 5L20 6" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
    </>
  ),
  play: <path d="M7 5.5v13l11-6.5z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="1.8" fill="currentColor" stroke="none" />,
  prev: (
    <>
      <path d="M6 5v14" />
      <path d="M18 5.5v13L8.5 12z" fill="currentColor" stroke="currentColor" strokeWidth="1" />
    </>
  ),
  next: (
    <>
      <path d="M18 5v14" />
      <path d="M6 5.5v13L15.5 12z" fill="currentColor" stroke="currentColor" strokeWidth="1" />
    </>
  ),
  repeat: (
    <>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </>
  ),
  repeatOne: (
    <>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      <path d="M11 10.5l1.3-.8v4.8" strokeWidth="1.8" />
    </>
  ),
  volume: (
    <>
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.8 5.5a9.5 9.5 0 0 1 0 13" />
    </>
  ),
  volumeMute: (
    <>
      <path d="M11 5L6 9H3v6h3l5 4V5z" />
      <path d="M22 9l-6 6M16 9l6 6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.8-3.8" />
    </>
  ),
  list: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <circle cx="4" cy="6" r=".8" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r=".8" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r=".8" fill="currentColor" stroke="none" />
    </>
  ),
  reset: (
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  x: <path d="M18 6L6 18M6 6l12 12" />,
  minus: <path d="M5 12h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  expand: <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  keyboard: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 13h.01M17 13h.01M9 16h6" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
};

export type IconName = keyof typeof P;

export function Icon({ name, className = "h-5 w-5", strokeWidth = 1.7 }: { name: string; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name] ?? P.note}
    </svg>
  );
}

/** Emoji trong giáo trình → icon vector */
export const EMOJI_ICON: Record<string, string> = {
  "🎻": "violin", "🧍": "posture", "🪶": "bow", "🎚️": "tuner", "🎵": "note", "↕️": "updown", "⏱️": "metronome", "🔀": "cross",
  "☝️": "finger", "✌️": "finger", "🎼": "scale", "📖": "book", "⭐": "star", "🐑": "lamb", "🎉": "sparkle", "🎙️": "mic",
  "✨": "sparkle", "〰️": "wave", "⛵": "sail", "👑": "crown", "🌊": "wave", "🏛️": "columns",
};

/** Ô icon có nền gradient theo màu cấp độ */
export function IconTile({ emoji, color = "#e2b45b", size = "md" }: { emoji: string; color?: string; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-16 w-16 rounded-2xl" : size === "sm" ? "h-9 w-9 rounded-xl" : "h-12 w-12 rounded-2xl";
  const ic = size === "lg" ? "h-8 w-8" : size === "sm" ? "h-5 w-5" : "h-6 w-6";
  return (
    <span className={`grid shrink-0 place-items-center ${box}`} style={{ background: `linear-gradient(135deg, ${color}40, ${color}14)`, color, boxShadow: `inset 0 0 0 1px ${color}55, 0 8px 20px -10px ${color}` }}>
      <Icon name={EMOJI_ICON[emoji] ?? "note"} className={ic} />
    </span>
  );
}
