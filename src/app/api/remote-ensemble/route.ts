import { randomBytes } from "node:crypto";
import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const postSchema = z.object({
  action: z.enum(["create", "join-track"]),
  songId: z.string().max(60).optional(),
  title: z.string().trim().min(2).max(100).optional(),
  inviteCode: z.string().trim().min(4).max(12).optional(),
  part: z.enum(["violin1", "violin2", "viola", "cello"]).optional(),
  recordingId: z.string().uuid().optional(),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const projects = await sql()`
    SELECT p.id, p.song_id, p.title, p.invite_code, p.created_at,
      (SELECT count(*)::int FROM ensemble_tracks t WHERE t.project_id = p.id) AS tracks_count
    FROM ensemble_projects p
    WHERE p.owner_id = ${user.id} OR EXISTS (SELECT 1 FROM ensemble_tracks t WHERE t.project_id = p.id AND t.user_id = ${user.id})
    ORDER BY p.created_at DESC LIMIT 20`;
  return json({ projects });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const db = sql();

  if (d.action === "create") {
    if (!d.songId || !d.title) return json({ error: "bad_request" }, 400);
    const code = randomBytes(3).toString("hex").toUpperCase();
    const [row] = await db<{ id: string; invite_code: string }[]>`
      INSERT INTO ensemble_projects (song_id, title, owner_id, invite_code)
      VALUES (${d.songId}, ${d.title}, ${user.id}, ${code})
      RETURNING id, invite_code`;
    return json({ ok: true, id: row.id, inviteCode: row.invite_code });
  }

  if (d.action === "join-track") {
    if (!d.inviteCode || !d.part) return json({ error: "bad_request" }, 400);
    const [p] = await db<{ id: string }[]>`SELECT id FROM ensemble_projects WHERE upper(invite_code) = ${d.inviteCode.toUpperCase()}`;
    if (!p) return json({ error: "not_found" }, 404);
    await db`
      INSERT INTO ensemble_tracks (project_id, user_id, part, recording_id)
      VALUES (${p.id}, ${user.id}, ${d.part}, ${d.recordingId ?? null})`;
    return json({ ok: true, projectId: p.id });
  }

  return json({ error: "bad_request" }, 400);
}
