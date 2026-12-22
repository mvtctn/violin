"use client";
import { useId } from "react";

/**
 * Cây vĩ nằm ngang (mũi vĩ bên trái, khóa vĩ bên phải), dài 1000 đơn vị, trục cán vĩ ở y = 0, lông vĩ ở y ≈ 16..20.
 * Cán gỗ pernambuco, quấn bạc + da, khóa vĩ gỗ mun với mắt xà cừ, đai bạc, ốc chỉnh lông.
 */
export function BowShape({ id: idProp }: { id?: string }) {
  const autoId = useId();
  const uid = (idProp ?? autoId).replace(/:/g, "");
  const u = (s: string) => `${s}-${uid}`;
  const url = (s: string) => `url(#${u(s)})`;
  return (
    <g>
      <defs>
        <linearGradient id={u("stick")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8642e" />
          <stop offset=".35" stopColor="#7a3512" />
          <stop offset=".5" stopColor="#d48a4c" />
          <stop offset=".65" stopColor="#6a2c0e" />
          <stop offset="1" stopColor="#3a1505" />
        </linearGradient>
        <linearGradient id={u("hair")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#d9ccb4" />
        </linearGradient>
        <linearGradient id={u("silver")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fafafa" />
          <stop offset=".45" stopColor="#9c9c9c" />
          <stop offset=".55" stopColor="#e8e8e8" />
          <stop offset="1" stopColor="#5d5d5d" />
        </linearGradient>
        <linearGradient id={u("ebony")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a332d" />
          <stop offset=".3" stopColor="#0d0b09" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <radialGradient id={u("pearl")} cx=".35" cy=".35" r=".7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".4" stopColor="#c9f1ff" />
          <stop offset=".7" stopColor="#f3c9ff" />
          <stop offset="1" stopColor="#8fb8c8" />
        </radialGradient>
        <linearGradient id={u("leather")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b4a3a" />
          <stop offset=".5" stopColor="#2a2018" />
          <stop offset="1" stopColor="#120c08" />
        </linearGradient>
        <pattern id={u("wind")} width="3" height="10" patternUnits="userSpaceOnUse">
          <rect width="3" height="10" fill={url("silver")} />
          <line x1="0" y1="0" x2="0" y2="10" stroke="#555" strokeWidth=".6" />
        </pattern>
      </defs>
      {/* Lông vĩ */}
      <path d="M40,14 L826,18 L826,22 L40,18 Z" fill={url("hair")} />
      <path d="M40,14 L826,18" stroke="#fff" strokeOpacity=".8" strokeWidth=".6" />
      {/* Cán vĩ: thon dần về mũi, hơi cong vào trong (camber) */}
      <path d="M30,-4 C300,6 600,6 930,-5 L930,5 C600,13 300,12 30,3 Z" fill={url("stick")} />
      <path d="M40,-1.5 C300,8 600,8 925,-2" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".8" />
      {/* Mũi vĩ */}
      <path d="M10,-14 C22,-16 34,-8 36,4 L40,20 L26,20 C18,8 8,0 10,-14 Z" fill={url("ebony")} />
      <path d="M26,20 L40,20 L40,14 Z" fill="#f4ecd8" />
      <path d="M11,-13 C20,-15 30,-9 33,0" fill="none" stroke="#f4ecd8" strokeWidth="2" />
      {/* Quấn bạc + da */}
      <rect x="742" y="-5.5" width="58" height="11" rx="2" fill={url("wind")} />
      <rect x="800" y="-6" width="26" height="12" rx="3" fill={url("leather")} />
      {/* Khóa vĩ (frog) */}
      <g>
        <path d="M826,-2 L900,-2 L900,22 C890,40 860,42 836,30 L826,22 Z" fill={url("ebony")} />
        <path d="M826,22 L836,30 C860,42 890,40 900,22" fill="none" stroke={url("silver")} strokeWidth="3" />
        <rect x="826" y="16" width="10" height="8" fill={url("silver")} />
        <circle cx="866" cy="12" r="7" fill={url("pearl")} stroke={url("silver")} strokeWidth="2" />
        <path d="M838,2 L894,2" stroke="#fff" strokeOpacity=".2" strokeWidth="2" />
      </g>
      {/* Ốc chỉnh lông */}
      <rect x="930" y="-6.5" width="6" height="13" fill={url("silver")} />
      <rect x="936" y="-6" width="34" height="12" rx="2" fill={url("ebony")} />
      <rect x="954" y="-6.5" width="4" height="13" fill={url("silver")} />
      <circle cx="972" cy="0" r="6.5" fill={url("silver")} />
      <circle cx="972" cy="0" r="3" fill={url("pearl")} />
    </g>
  );
}

export function BowSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 -24 1000 70" className={className} role="img" aria-label="Violin bow">
      <BowShape />
    </svg>
  );
}
