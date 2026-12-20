import { makeT, type Lang } from "@/i18n/dict";

/** Lịch nhiệt 12 tuần luyện tập (server component, chỉ SVG). */
export function Heatmap({ data, today, goal, lang = "vi" }: { data: { d: string; minutes: number }[]; today: string; goal: number; lang?: Lang }) {
  const t = makeT(lang);
  const days = t("s.heatDays").split(",");
  const map = new Map(data.map((r) => [r.d, r.minutes]));
  const end = new Date(today + "T00:00:00Z");
  const endDow = (end.getUTCDay() + 6) % 7; // Thứ 2 = 0
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (11 * 7 + endDow));
  const cells: { x: number; y: number; d: string; m: number }[] = [];
  for (let i = 0; i < 12 * 7; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    if (d > end) break;
    const key = d.toISOString().slice(0, 10);
    cells.push({ x: Math.floor(i / 7), y: i % 7, d: key, m: map.get(key) ?? 0 });
  }
  const color = (m: number) => (m === 0 ? "#ffffff0d" : m < goal / 2 ? "#e2b45b44" : m < goal ? "#e2b45b88" : "#e2b45b");
  return (
    <svg viewBox="0 0 230 120" className="w-full">
      {days.map((l, i) => (
        <text key={i} x="0" y={14 + i * 15} fontSize="8" fill="#b8ab9b">
          {l}
        </text>
      ))}
      {cells.map((c) => (
        <rect key={c.d} x={22 + c.x * 17} y={5 + c.y * 15} width="13" height="12" rx="3" fill={color(c.m)} stroke={c.d === today ? "#f6eddf" : "none"}>
          <title>{`${c.d.split("-").reverse().join("/")}: ${c.m} ${t("c.min")}`}</title>
        </rect>
      ))}
    </svg>
  );
}
