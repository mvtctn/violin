import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [proj] = await db<{ id: string; song_id: string; title: string; owner_id: string; invite_code: string }[]>`
    SELECT id, song_id, title, owner_id, invite_code FROM ensemble_projects WHERE id = ${projectId}`;
  if (!proj) return json({ error: "not_found" }, 404);

  const isMember =
    proj.owner_id === user.id ||
    Boolean((await db`SELECT 1 FROM ensemble_tracks WHERE project_id = ${projectId} AND user_id = ${user.id} LIMIT 1`).length);
  if (!isMember) return json({ error: "forbidden" }, 403);

  const tracks = await db<{ id: string; user_id: string; part: string; recording_id: string | null; name: string }[]>`
    SELECT
      t.id, t.user_id, t.part, t.recording_id,
      CASE WHEN p.show_on_leaderboard OR t.user_id = ${user.id}
           THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(t.user_id, 1, 4))
           ELSE 'Violinist #' || substr(t.user_id, 1, 4) END AS name
    FROM ensemble_tracks t
    JOIN profiles p ON p.user_id = t.user_id
    WHERE t.project_id = ${projectId}
    ORDER BY t.part ASC, t.created_at ASC`;

  return json({
    project: {
      id: proj.id,
      song_id: proj.song_id,
      title: proj.title,
      invite_code: proj.owner_id === user.id ? proj.invite_code : null,
      isOwner: proj.owner_id === user.id,
    },
    tracks,
  });
}
