/** Thước đo độ lệch (−50 đến +50 cent) nằm ngang, bản riêng của ứng dụng. */
export function Gauge({ cents, active, tolerance = 10, size = 320 }: { cents: number | null; active: boolean; tolerance?: number; size?: number }) {
  const on = active && cents != null;
  const c = on ? Math.max(-50, Math.min(50, cents)) : 0;
  const ok = on && Math.abs(cents) <= tolerance;
  const x = (v: number) => 182 + v * 3.4;
  return (
    <svg viewBox="0 0 364 92" width={size} className="max-w-full">
      <rect x={x(-tolerance)} y="24" width={tolerance * 6.8} height="36" rx="3" fill="var(--color-teal)" opacity={ok ? 0.45 : 0.22} />
      {Array.from({ length: 21 }, (_, i) => (
        <line key={i} x1={12 + i * 17} x2={12 + i * 17} y1={i % 5 ? 38 : 28} y2="56" stroke="var(--color-cream)" strokeOpacity=".35" strokeWidth="1.5" />
      ))}
      {on && <line x1={x(c)} x2={x(c)} y1="12" y2="66" stroke={ok ? "var(--color-teal)" : "var(--color-cream)"} strokeWidth="3" strokeLinecap="round" />}
      {[-50, 0, 50].map((v) => (
        <text key={v} x={v === 0 ? 182 : v < 0 ? 18 : 344} y="86" fontSize="14" fill="var(--color-muted)" textAnchor="middle">
          {v > 0 ? "+50" : v < 0 ? "−50" : "0"}
        </text>
      ))}
    </svg>
  );
}
