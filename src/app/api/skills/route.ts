import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { vnToday } from "@/lib/progress";
import { review, reviewBars, SKILL_KEY, type SkillRow } from "@/lib/skills";

export const dynamic = "force-dynamic";

const bar = z.number().int().min(0).max(9999);
const score = z.number().min(0).max(100);
const item = z.object({ skillKey: z.string().max(100).regex(SKILL_KEY), score });
const updateSchema = z.object({
  items: z.array(item).max(40),
  /** Điểm từng ô của lượt chơi và các đoạn yếu mới, để theo dõi đoạn cần ôn trong bài. */
  song: z
    .object({
      id: z.string().regex(/^[a-z0-9-]{1,80}$/),
      bars: z.array(z.object({ bar, score })).max(1000),
      weak: z.array(z.object({ from: bar, to: bar }).refine((w) => w.from <= w.to && w.to - w.from < 8)).max(3),
    })
    .optional(),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const rows = await sql()<SkillRow[]>`
    SELECT skill_key, accuracy, attempts, ease_factor, interval_days, to_char(next_review_date, 'YYYY-MM-DD') AS next_review_date
    FROM skill_stats
    WHERE user_id = ${user.id}
    ORDER BY next_review_date ASC, accuracy ASC`;
  return json({ items: rows });
}

/** Lưu kết quả một lượt chơi có chấm bằng micro. */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = updateSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const items = new Map(parsed.data.items.map((i) => [i.skillKey, i.score]));
  const song = parsed.data.song;
  const today = vnToday();

  await sql().begin(async (tx) => {
    // Khóa theo người dùng để hai lượt gửi gần nhau không ghi đè lịch ôn của nhau
    await tx`SELECT 1 FROM profiles WHERE user_id = ${user.id} FOR UPDATE`;
    const rows = await tx<SkillRow[]>`
      SELECT skill_key, accuracy, attempts, ease_factor, interval_days, to_char(next_review_date, 'YYYY-MM-DD') AS next_review_date
      FROM skill_stats
      WHERE user_id = ${user.id} AND (skill_key = ANY(${[...items.keys()]}) OR skill_key LIKE ${song ? `bar:${song.id}:%` : ""})`;
    const by = new Map(rows.map((r) => [r.skill_key, r]));
    const save = [...items].map(([k, s]) => review(by.get(k), k, s, today));
    const bars = song ? reviewBars(rows, song.id, song.bars, song.weak, today) : { save: [], drop: [] };
    // Một mã chỉ được ghi một lần trong cùng câu lệnh
    const all = [...new Map([...save, ...bars.save].map((r) => [r.skill_key, { user_id: user.id, ...r }])).values()];
    if (bars.drop.length) await tx`DELETE FROM skill_stats WHERE user_id = ${user.id} AND skill_key = ANY(${bars.drop})`;
    if (all.length)
      await tx`
        INSERT INTO skill_stats ${tx(all, "user_id", "skill_key", "accuracy", "attempts", "ease_factor", "interval_days", "next_review_date")}
        ON CONFLICT (user_id, skill_key) DO UPDATE SET
          accuracy = EXCLUDED.accuracy,
          attempts = EXCLUDED.attempts,
          ease_factor = EXCLUDED.ease_factor,
          interval_days = EXCLUDED.interval_days,
          next_review_date = EXCLUDED.next_review_date,
          updated_at = now()`;
  });
  return json({ ok: true });
}
