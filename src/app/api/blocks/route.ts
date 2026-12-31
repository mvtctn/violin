import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Những người mình đã chặn. */
export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const blocks = await sql()`
    SELECT b.blocked_id AS user_id, COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4)) AS display_name
    FROM user_blocks b JOIN profiles p ON p.user_id = b.blocked_id
    WHERE b.blocker_id = ${user.id} ORDER BY b.created_at DESC LIMIT 200`;
  return json({ blocks });
}

const schema = z.object({ userId: z.string().min(1).max(120), blocked: z.boolean() });

/** Chặn hoặc bỏ chặn. Chặn thì người kia cũng rời khỏi các dự án của mình và không vào lại được. */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success || parsed.data.userId === user.id) return json({ error: "bad_request" }, 400);
  const { userId, blocked } = parsed.data;
  const db = sql();
  if (!blocked) {
    await db`DELETE FROM user_blocks WHERE blocker_id = ${user.id} AND blocked_id = ${userId}`;
    return json({ ok: true });
  }
  const [target] = await db`SELECT 1 FROM profiles WHERE user_id = ${userId} AND user_id <> '__deleted_user__'`;
  if (!target) return json({ error: "not_found" }, 404);
  await db.begin(async (tx) => {
    await tx`INSERT INTO user_blocks (blocker_id, blocked_id) VALUES (${user.id}, ${userId}) ON CONFLICT DO NOTHING`;
    await tx`
      UPDATE ensemble_members SET status = 'removed'
      WHERE user_id = ${userId} AND project_id IN (SELECT id FROM ensemble_projects WHERE owner_id = ${user.id})`;
    await tx`
      UPDATE ensemble_live_participants SET status = 'kicked'
      WHERE user_id = ${userId} AND session_id IN (SELECT id FROM ensemble_live_sessions WHERE host_id = ${user.id} AND status = 'open')`;
  });
  return json({ ok: true });
}
