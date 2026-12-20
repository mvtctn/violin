import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
const DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** Xuất lịch tập ra file .ics (lặp hằng tuần) để thêm vào Google Calendar / điện thoại. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  const rows = await sql()<{ id: string; weekday: number; time: string; minutes: number; focus: string }[]>`
    SELECT id, weekday, time_of_day AS time, minutes, focus FROM schedules WHERE user_id = ${user.id}`;
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Violin Academy//VI", "CALSCALE:GREGORIAN"];
  for (const r of rows) {
    // Ngày gần nhất (theo giờ VN) rơi đúng thứ trong tuần.
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() + ((r.weekday - d.getUTCDay() + 7) % 7));
    const [h, m] = r.time.split(":").map(Number);
    const ymd = d.toISOString().slice(0, 10).replace(/-/g, "");
    const start = `${ymd}T${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
    const endMin = h * 60 + m + r.minutes;
    const end = `${ymd}T${String(Math.floor(endMin / 60) % 24).padStart(2, "0")}${String(endMin % 60).padStart(2, "0")}00`;
    const summary = ("Tập Violin" + (r.focus ? `: ${r.focus}` : "")).replace(/[,;\\]/g, " ");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${r.id}@violin-academy`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Ho_Chi_Minh:${start}`,
      `DTEND;TZID=Asia/Ho_Chi_Minh:${end}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${DAYS[r.weekday]}`,
      `SUMMARY:${summary}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT10M",
      "ACTION:DISPLAY",
      "DESCRIPTION:Sắp đến giờ tập Violin!",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n"), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="lich-tap-violin.ics"', "Cache-Control": "no-store" },
  });
}
