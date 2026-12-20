import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ projectId: string; trackId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { projectId, trackId } = await params;
  if (!z.string().uuid().safeParse(projectId).success || !z.string().uuid().safeParse(trackId).success) {
    return json({ error: "bad_request" }, 400);
  }

  const db = sql();
  const [allowed] = await db<{ ok: number }[]>`
    SELECT 1 AS ok
    FROM ensemble_projects p
    WHERE p.id = ${projectId}
      AND (p.owner_id = ${user.id} OR EXISTS (SELECT 1 FROM ensemble_tracks m WHERE m.project_id = p.id AND m.user_id = ${user.id}))`;
  if (!allowed) return json({ error: "forbidden" }, 403);

  const [row] = await db<{ data: Buffer; mime: string }[]>`
    SELECT r.data, r.mime
    FROM ensemble_tracks t
    JOIN recordings r ON r.id = t.recording_id
    WHERE t.id = ${trackId} AND t.project_id = ${projectId}`;
  if (!row) return json({ error: "not_found" }, 404);

  return new Response(new Uint8Array(row.data), {
    status: 200,
    headers: { "Content-Type": row.mime || "audio/webm", "Cache-Control": "private, no-store" },
  });
}
