import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { getEnsembleAccess } from "@/lib/ensemble-auth";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ projectId: string; takeId: string }> },
) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { projectId, takeId } = await params;
  if (!z.string().uuid().safeParse(projectId).success || !z.string().uuid().safeParse(takeId).success) {
    return json({ error: "not_found" }, 404);
  }
  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const db = sql();
  const [take] = await db<{ id: string; mime: string; recording_id: string | null }[]>`
    SELECT id, mime, recording_id FROM ensemble_takes WHERE id = ${takeId} AND project_id = ${projectId}`;
  if (!take) return json({ error: "not_found" }, 404);

  const chunks = await db<{ data: Buffer }[]>`
    SELECT data FROM ensemble_take_chunks WHERE take_id = ${takeId} ORDER BY chunk_index ASC`;
  if (chunks.length > 0) {
    const merged = Buffer.concat(chunks.map((c) => Buffer.from(c.data)));
    return new Response(new Uint8Array(merged), {
      status: 200,
      headers: { "Content-Type": take.mime || "audio/webm", "Cache-Control": "private, max-age=3600" },
    });
  }

  if (take.recording_id) {
    const [rec] = await db<{ data: Buffer; mime: string }[]>`
      SELECT data, mime FROM recordings WHERE id = ${take.recording_id}`;
    if (rec) {
      return new Response(new Uint8Array(rec.data), {
        status: 200,
        headers: { "Content-Type": rec.mime || "audio/webm", "Cache-Control": "private, max-age=3600" },
      });
    }
  }

  return json({ error: "not_found" }, 404);
}
