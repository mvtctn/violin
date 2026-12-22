import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { vnToday } from "@/lib/progress";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  skillKey: z.string().min(1).max(40),
  score: z.number().min(0).max(100),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const rows = await sql()<{ skill_key: string; accuracy: number; attempts: number; ease_factor: number; interval_days: number; next_review_date: string }[]>`
    SELECT skill_key, accuracy, attempts, ease_factor, interval_days, to_char(next_review_date, 'YYYY-MM-DD') AS next_review_date
    FROM skill_stats
    WHERE user_id = ${user.id}
    ORDER BY next_review_date ASC, accuracy ASC`;
  return json({ items: rows });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = updateSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { skillKey, score } = parsed.data;
  const q = score >= 90 ? 5 : score >= 75 ? 4 : score >= 60 ? 3 : 2;
  const db = sql();
  const [prev] = await db<{ accuracy: number; attempts: number; ease_factor: number; interval_days: number }[]>`
    SELECT accuracy, attempts, ease_factor, interval_days FROM skill_stats WHERE user_id = ${user.id} AND skill_key = ${skillKey}`;

  const attempts = (prev?.attempts ?? 0) + 1;
  const accuracy = prev ? Number((prev.accuracy * 0.7 + score * 0.3).toFixed(1)) : score;
  let ef = prev?.ease_factor ?? 2.5;
  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  const interval = q < 3 ? 1 : prev?.interval_days ? (prev.interval_days === 1 ? 3 : Math.round(prev.interval_days * ef)) : 1;

  await db`
    INSERT INTO skill_stats (user_id, skill_key, accuracy, attempts, ease_factor, interval_days, next_review_date, updated_at)
    VALUES (${user.id}, ${skillKey}, ${accuracy}, ${attempts}, ${ef}, ${interval}, ${vnToday()}::date + ${interval}::int, now())
    ON CONFLICT (user_id, skill_key) DO UPDATE SET
      accuracy = EXCLUDED.accuracy,
      attempts = EXCLUDED.attempts,
      ease_factor = EXCLUDED.ease_factor,
      interval_days = EXCLUDED.interval_days,
      next_review_date = EXCLUDED.next_review_date,
      updated_at = now()`;

  return json({ ok: true, accuracy, attempts, intervalDays: interval });
}
