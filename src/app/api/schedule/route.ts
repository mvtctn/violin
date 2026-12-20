import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { award } from "@/lib/progress";

export const dynamic = "force-dynamic";

const item = z.object({
  weekday: z.number().int().min(0).max(6),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  minutes: z.number().int().min(5).max(180),
  focus: z.string().max(80).default(""),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const rows = await sql()`SELECT id, weekday, time_of_day AS time, minutes, focus FROM schedules WHERE user_id = ${user.id} ORDER BY weekday, time_of_day`;
  return json({ items: rows });
}

/** Thay toàn bộ lịch tập hằng tuần. */
export async function PUT(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = z.object({ items: z.array(item).max(21) }).safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const db = sql();
  await db.begin(async (tx) => {
    await tx`DELETE FROM schedules WHERE user_id = ${user.id}`;
    for (const it of parsed.data.items) {
      await tx`INSERT INTO schedules (user_id, weekday, time_of_day, minutes, focus) VALUES (${user.id}, ${it.weekday}, ${it.time}, ${it.minutes}, ${it.focus})`;
    }
  });
  const newBadges = parsed.data.items.length ? await award(user.id, ["schedule"]) : [];
  return json({ ok: true, newBadges });
}
