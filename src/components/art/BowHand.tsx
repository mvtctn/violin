"use client";
import { useId } from "react";
import { BowShape } from "./Bow";
import { useLang } from "@/lib/i18n-client";

/** Cận cảnh bàn tay phải cầm vĩ (vùng khóa vĩ), các ngón đánh số 1..5 = cái, trỏ, giữa, áp út, út. */
export const BOW_FINGERS = [
  { x: 826, y: 12 }, // cái
  { x: 786, y: 0 }, // trỏ
  { x: 820, y: 6 }, // giữa
  { x: 848, y: 6 }, // áp út
  { x: 876, y: -6 }, // út
];

export function BowHand({ active, onPick, className, tipLabel = "← về phía mũi vĩ" }: { active: number; onPick?: (i: number) => void; className?: string; tipLabel?: string }) {
  const lang = useLang();
  const uid = useId().replace(/:/g, "");
  const u = (s: string) => `${s}-${uid}`;
  const url = (s: string) => `url(#${u(s)})`;
  const finger = (x0: number, y0: number, x1: number, y1: number, w: number, bend = 10) => `M${x0},${y0} Q${(x0 + x1) / 2 + bend},${(y0 + y1) / 2} ${x1},${y1}`;
  return (
    <svg viewBox="640 -130 380 200" className={className} role="img" aria-label={lang === "en" ? "Bow hold" : "Cách cầm vĩ"}>
      <defs>
        <linearGradient id={u("skin")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3cba8" />
          <stop offset="1" stopColor="#c58a64" />
        </linearGradient>
        <linearGradient id={u("skinD")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9a27c" />
          <stop offset="1" stopColor="#a56a48" />
        </linearGradient>
        <filter id={u("sh")}>
          <feDropShadow dx="2" dy="4" stdDeviation="3" floodOpacity=".45" />
        </filter>
      </defs>
      <g transform="translate(0 0)">
        <BowShape id={`${uid}b`} />
      </g>
      {/* Ngón cái ở dưới, cong, chạm góc khóa vĩ */}
      <path d={finger(900, 44, 828, 14, 0, -6)} stroke={url("skinD")} strokeWidth="15" strokeLinecap="round" fill="none" filter={url("sh")} />
      {/* Mu bàn tay */}
      <path d="M770,-62 C790,-104 880,-108 912,-70 C924,-52 912,-36 890,-34 L780,-40 C766,-44 764,-52 770,-62 Z" fill={url("skin")} filter={url("sh")} />
      <path d="M786,-70 C820,-90 870,-92 900,-72" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" />
      {/* Ngón trỏ: đốt 2 trên cán vĩ */}
      <path d={finger(784, -48, 782, 6, 0, -10)} stroke={url("skin")} strokeWidth="15" strokeLinecap="round" fill="none" filter={url("sh")} />
      {/* Ngón giữa & áp út vòng qua cán */}
      <path d={finger(818, -44, 822, 14, 0, -8)} stroke={url("skin")} strokeWidth="15" strokeLinecap="round" fill="none" filter={url("sh")} />
      <path d={finger(850, -42, 850, 14, 0, -6)} stroke={url("skin")} strokeWidth="14" strokeLinecap="round" fill="none" filter={url("sh")} />
      {/* Ngón út cong, đầu ngón đứng trên cán */}
      <path d="M882,-42 Q892,-24 878,-8" stroke={url("skin")} strokeWidth="12" strokeLinecap="round" fill="none" filter={url("sh")} />
      {BOW_FINGERS.map((f, i) => (
        <g key={i} onMouseEnter={() => onPick?.(i)} onClick={() => onPick?.(i)} style={{ cursor: "pointer" }}>
          <circle cx={f.x} cy={f.y} r={active === i ? 11 : 8} fill={active === i ? "#e2b45b" : "#c55d8a"} stroke="#fff" strokeWidth="1.6">
            {active === i && <animate attributeName="r" values="9;12;9" dur="1.4s" repeatCount="indefinite" />}
          </circle>
          <text x={f.x} y={f.y + 4} fontSize="10" fontWeight="800" textAnchor="middle" fill="#17111d" pointerEvents="none">
            {i + 1}
          </text>
        </g>
      ))}
      <text x="655" y="56" fontSize="11" fill="#b8ab9b">
        {tipLabel}
      </text>
    </svg>
  );
}
