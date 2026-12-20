import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
const body = z.object({
  displayName: z.string().trim().max(60),
  dailyGoal: z.number().int().min(5).max(180),
  showOnLeaderboard: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const name = parsed.data.displayName.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  const showLb = parsed.data.showOnLeaderboard ?? false;
  await sql()`UPDATE profiles SET display_name = ${name}, daily_goal_min = ${parsed.data.dailyGoal}, show_on_leaderboard = ${showLb}, updated_at = now() WHERE user_id = ${user.id}`;
  return json({ ok: true });
}
