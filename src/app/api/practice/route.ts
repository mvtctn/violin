import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { award, streakBadges, touchPractice } from "@/lib/progress";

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
  const { minutes, kind, note } = parsed.data;
  await sql()`INSERT INTO practice_sessions (user_id, minutes, kind, note) VALUES (${user.id}, ${minutes}, ${kind}, ${note ?? null})`;
  const prof = await touchPractice(user.id, minutes * 2, minutes);
  const ids = streakBadges(prof.streak, prof.total_minutes);
  if (kind === "tuner") ids.push("tuner");
  const newBadges = await award(user.id, ids);
  return json({ ok: true, totalXp: prof.xp, streak: prof.streak, newBadges });
}
