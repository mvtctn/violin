import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { award, streakBadges, touchPractice, vnToday } from "@/lib/progress";
import { creditMinutes } from "@/lib/practice-credit";

export const dynamic = "force-dynamic";
const body = z.object({
  minutes: z.number().int().min(1).max(240),
  kind: z.enum(["free", "tuner", "metronome"]),
  note: z.string().max(300).optional(),
});

/** Ghi một buổi luyện tập tự do / lên dây / metronome. */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { kind, note } = parsed.data;

  // Khóa hồ sơ trong giao dịch để nhiều yêu cầu gửi cùng lúc không vượt được giới hạn thời gian thật
  const minutes = await sql().begin(async (tx) => {
    await tx`SELECT 1 FROM profiles WHERE user_id = ${user.id} FOR UPDATE`;
    const recent = await tx<{ age: number; minutes: number }[]>`
      SELECT extract(epoch FROM clock_timestamp() - created_at)::float8 AS age, minutes FROM practice_sessions
      WHERE user_id = ${user.id} AND kind IN ('free', 'tuner', 'metronome') AND created_at > now() - interval '24 hours'
      ORDER BY created_at DESC`;
    const credited = creditMinutes(recent.map((r) => ({ at: -r.age * 1000, minutes: r.minutes })), 0, parsed.data.minutes);
    if (credited > 0) {
      await tx`INSERT INTO practice_sessions (user_id, practice_date, minutes, kind, note) VALUES (${user.id}, ${vnToday()}, ${credited}, ${kind}, ${note ?? null})`;
    }
    return credited;
  });
  if (minutes === 0) {
    const [p] = await sql()<{ xp: number; streak: number }[]>`SELECT xp, streak FROM profiles WHERE user_id = ${user.id}`;
    return json({ ok: true, minutes: 0, xp: 0, totalXp: p?.xp ?? 0, streak: p?.streak ?? 0, newBadges: [] });
  }
  const prof = await touchPractice(user.id, minutes * 2, minutes);
  const ids = streakBadges(prof.streak, prof.total_minutes);
  if (kind === "tuner") ids.push("tuner");
  const newBadges = await award(user.id, ids);
  return json({ ok: true, minutes, xp: minutes * 2, totalXp: prof.xp, streak: prof.streak, newBadges });
}
