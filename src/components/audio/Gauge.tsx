"use client";
import { useT } from "@/lib/i18n-client";

/** Kim chỉ độ lệch cent (-50..+50). */
export function Gauge({ cents, active, tolerance = 10, size = 320 }: { cents: number | null; active: boolean; tolerance?: number; size?: number }) {
  const t = useT();
  const c = cents == null ? 0 : Math.max(-50, Math.min(50, cents));
  const angle = (c / 50) * 60;
  const ok = active && cents != null && Math.abs(cents) <= tolerance;
  const color = !active || cents == null ? "#6b6070" : ok ? "#5fb3a1" : Math.abs(cents) < 25 ? "#e2b45b" : "#e0675e";
  const r = 130;
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [160 + r * Math.sin((a * Math.PI) / 180), 160 - r * Math.cos((a * Math.PI) / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M${x0},${y0} A${r},${r} 0 0 1 ${x1},${y1}`;
  };
  const tolA = (tolerance / 50) * 60;
  return (
    <svg viewBox="0 0 320 190" width={size} className="max-w-full">
      <path d={arc(-60, 60)} stroke="#ffffff18" strokeWidth="18" fill="none" strokeLinecap="round" />
      <path d={arc(-60, -30)} stroke="#e0675e55" strokeWidth="18" fill="none" />
      <path d={arc(30, 60)} stroke="#e0675e55" strokeWidth="18" fill="none" />
      <path d={arc(-tolA, tolA)} stroke="#5fb3a1" strokeWidth="18" fill="none" opacity={ok ? 1 : 0.55} />
      {[-50, -25, 0, 25, 50].map((v) => {
        const a = ((v / 50) * 60 * Math.PI) / 180;
        return (
          <g key={v}>
            <line x1={160 + 108 * Math.sin(a)} y1={160 - 108 * Math.cos(a)} x2={160 + 98 * Math.sin(a)} y2={160 - 98 * Math.cos(a)} stroke="#cbbfae" strokeWidth="2" />
            <text x={160 + 86 * Math.sin(a)} y={164 - 86 * Math.cos(a)} fontSize="10" fill="#b8ab9b" textAnchor="middle">
              {v > 0 ? `+${v}` : v}
            </text>
          </g>
        );
      })}
      <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "160px 160px", transition: "transform .12s ease-out" }}>
        <line x1="160" y1="160" x2="160" y2="42" stroke={color} strokeWidth="4" strokeLinecap="round" />
        <circle cx="160" cy="42" r="6" fill={color} />
      </g>
      <circle cx="160" cy="160" r="12" fill="#1b1520" stroke={color} strokeWidth="3" />
      <text x="40" y="186" fontSize="11" fill="#b8ab9b">
        {t("tu.flat")}
      </text>
      <text x="280" y="186" fontSize="11" fill="#b8ab9b" textAnchor="end">
        {t("tu.sharp")}
      </text>
    </svg>
  );
}
