import { useId } from "react";

/** Biểu trưng (logo mark) của thương hiệu Violit: chữ V cách điệu vĩ cầm + tia sáng âm nhạc. */
export function ViolitMark({ className = "h-9 w-9" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden>
      <defs>
        <linearGradient id={`vb-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b1b38" />
          <stop offset=".55" stopColor="#171020" />
          <stop offset="1" stopColor="#0b0810" />
        </linearGradient>
        <linearGradient id={`vg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe6a3" />
          <stop offset=".48" stopColor="#e2b45b" />
          <stop offset="1" stopColor="#c55d8a" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#vb-${uid})`} />
      <rect x="10" y="10" width="492" height="492" rx="108" fill="none" stroke={`url(#vg-${uid})`} strokeOpacity=".32" strokeWidth="6" />
      <g stroke="#f6eddf" strokeOpacity=".18" strokeWidth="3">
        <line x1="232" y1="88" x2="244" y2="410" />
        <line x1="248" y1="84" x2="252" y2="414" />
        <line x1="264" y1="84" x2="260" y2="414" />
        <line x1="280" y1="88" x2="268" y2="410" />
      </g>
      <path d="M126 138 L242 384 C248 396 264 396 270 384 L386 138" fill="none" stroke={`url(#vg-${uid})`} strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M256 122 C270 158 294 176 294 206 C294 228 277 244 256 244 C235 244 218 228 218 206 C218 176 242 158 256 122 Z" fill={`url(#vg-${uid})`} />
      <circle cx="256" cy="204" r="11" fill="#171020" />
      <line x1="112" y1="312" x2="404" y2="152" stroke="#ffe6a3" strokeWidth="10" strokeLinecap="round" strokeOpacity=".85" />
    </svg>
  );
}

export function ViolitWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-tight ${className}`}>
      Vio<span className="text-gradient">lit</span>
    </span>
  );
}
