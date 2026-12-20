"use client";
import { useId } from "react";
import { ViolinShape } from "./Violin";
import { BowShape } from "./Bow";
import { useLang } from "@/lib/i18n-client";

/** Minh họa người chơi violin (nửa thân trên) với chú thích tư thế. active = chỉ số chú thích đang chọn. */
export const POSTURE_POINTS: { x: number; y: number; lx: number; ly: number; anchor: "start" | "end" }[] = [
  { x: 282, y: 505, lx: 40, ly: 500, anchor: "start" },
  { x: 168, y: 282, lx: 30, ly: 330, anchor: "start" },
  { x: 372, y: 246, lx: 600, ly: 300, anchor: "end" },
  { x: 296, y: 211, lx: 40, ly: 150, anchor: "start" },
  { x: 578, y: 124, lx: 600, ly: 58, anchor: "end" },
  { x: 487, y: 262, lx: 600, ly: 400, anchor: "end" },
  { x: 352, y: 156, lx: 40, ly: 70, anchor: "start" },
];

export function Violinist({ active, labels, className }: { active: number | null; labels: string[]; className?: string }) {
  const lang = useLang();
  const uid = useId().replace(/:/g, "");
  const u = (s: string) => `${s}-${uid}`;
  const url = (s: string) => `url(#${u(s)})`;
  // Đàn: tâm xoay ở nút cuối (150,700), xoay 68°, tỉ lệ 0.44, đặt ở (300,235)
  const violinT = "translate(300 235) rotate(68) scale(0.44) translate(-150 -700)";
  // Vĩ: khóa vĩ ở (355,154), hướng về mũi vĩ xuống phải
  const bowT = "translate(355 154) rotate(-112) scale(0.36) translate(-866 -10)";
  return (
    <svg viewBox="0 0 640 540" className={className} role="img" aria-label={lang === "en" ? "Violin posture" : "Tư thế chơi violin"}>
      <defs>
        <radialGradient id={u("spot")} cx=".5" cy=".35" r=".6">
          <stop offset="0" stopColor="#e2b45b" stopOpacity=".22" />
          <stop offset="1" stopColor="#e2b45b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={u("skin")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0c6a2" />
          <stop offset="1" stopColor="#b97b57" />
        </linearGradient>
        <linearGradient id={u("cloth")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#14101a" />
          <stop offset=".5" stopColor="#2a2233" />
          <stop offset="1" stopColor="#0d0a11" />
        </linearGradient>
        <linearGradient id={u("hair")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2618" />
          <stop offset="1" stopColor="#120a05" />
        </linearGradient>
        <filter id={u("soft")}>
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>

      <ellipse cx="320" cy="250" rx="300" ry="250" fill={url("spot")} />

      {/* Thân */}
      <path d="M150,282 C166,256 214,247 250,245 L312,245 C352,247 396,257 410,282 C426,322 420,430 412,540 L156,540 C146,430 138,322 150,282 Z" fill={url("cloth")} />
      <path d="M150,282 C166,256 214,247 250,245 L312,245 C352,247 396,257 410,282" fill="none" stroke="#e2b45b" strokeOpacity=".35" strokeWidth="2" />
      {/* Cổ áo */}
      <path d="M258,246 L281,300 L304,246" fill="#e9e0d2" />
      <path d="M258,246 L281,300 L304,246" fill="none" stroke="#14101a" strokeWidth="3" />
      {/* Cổ + đầu */}
      <path d="M262,190 L302,190 L306,250 L256,250 Z" fill={url("skin")} />
      <path d="M262,224 C272,236 294,236 304,224 L306,250 L256,250 Z" fill="#000" opacity=".18" />
      <g transform="rotate(14 282 150)">
        <ellipse cx="282" cy="150" rx="40" ry="50" fill={url("skin")} />
        <path d="M242,150 C236,100 262,86 284,88 C312,88 330,108 324,150 C318,128 304,118 284,118 C262,118 248,130 242,150 Z" fill={url("hair")} />
        <path d="M240,150 C238,170 244,186 250,192 C246,172 246,160 248,146 Z" fill={url("hair")} />
        <ellipse cx="243" cy="156" rx="6" ry="11" fill="#c98d6a" />
        <path d="M296,192 C306,190 316,180 320,168" fill="none" stroke="#8d573a" strokeOpacity=".5" strokeWidth="2" />
      </g>

      {/* Tay trái (phía phải hình): bắp tay → khuỷu dưới đàn → cẳng tay lên cần đàn */}
      <path d="M394,286 L442,388" stroke={url("cloth")} strokeWidth="46" strokeLinecap="round" />
      <path d="M442,388 L512,170" stroke={url("cloth")} strokeWidth="34" strokeLinecap="round" />
      <path d="M498,214 L514,166" stroke={url("skin")} strokeWidth="24" strokeLinecap="round" />
      <ellipse cx="516" cy="160" rx="16" ry="12" fill={url("skin")} transform="rotate(-20 516 160)" />

      {/* Đàn */}
      <g transform={violinT}>
        <ViolinShape id={`${uid}v`} />
      </g>

      {/* Ngón tay trái đặt trên phím */}
      {[0, 1, 2].map((k) => (
        <path key={k} d={`M${510 + k * 9},${168 - k * 3} q 8,-22 ${18 + k * 2},-26`} stroke={url("skin")} strokeWidth="7" strokeLinecap="round" fill="none" />
      ))}

      {/* Tay phải + vĩ */}
      <path d="M168,288 L192,218" stroke={url("cloth")} strokeWidth="44" strokeLinecap="round" />
      <path d="M192,218 L338,160" stroke={url("cloth")} strokeWidth="32" strokeLinecap="round" />
      <path d="M300,174 L340,158" stroke={url("skin")} strokeWidth="22" strokeLinecap="round" />
      <g transform={bowT}>
        <BowShape id={`${uid}b`} />
      </g>
      <ellipse cx="352" cy="154" rx="17" ry="13" fill={url("skin")} transform="rotate(-25 352 154)" />
      {[0, 1, 2].map((k) => (
        <path key={k} d={`M${348 + k * 6},${144 + k * 4} q 14,2 18,14`} stroke={url("skin")} strokeWidth="6.5" strokeLinecap="round" fill="none" />
      ))}

      {/* Chú thích */}
      {POSTURE_POINTS.map((p, i) => {
        const on = active === i;
        const label = labels[i];
        if (!label) return null;
        return (
          <g key={i} opacity={active == null || on ? 1 : 0.35} style={{ transition: "opacity .25s" }}>
            <line x1={p.x} y1={p.y} x2={p.lx} y2={p.ly} stroke="#e2b45b" strokeWidth={on ? 2 : 1.2} strokeDasharray={on ? "0" : "4 3"} />
            <circle cx={p.x} cy={p.y} r={on ? 8 : 5} fill="#e2b45b" stroke="#fff" strokeWidth="1.5">
              {on && <animate attributeName="r" values="6;10;6" dur="1.4s" repeatCount="indefinite" />}
            </circle>
            <g transform={`translate(${p.lx} ${p.ly})`}>
              <rect x={p.anchor === "start" ? -4 : -label.length * 7.2 - 10} y="-14" width={label.length * 7.2 + 14} height="24" rx="12" fill={on ? "#e2b45b" : "#17111d"} stroke="#e2b45b" strokeOpacity=".6" />
              <text x={p.anchor === "start" ? 3 : -3} y="3" fontSize="12.5" fontWeight="600" fill={on ? "#17111d" : "#f6eddf"} textAnchor={p.anchor}>
                {i + 1}. {label}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
