import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { cleanText } from "@/lib/invite";
import { canEditMix, getEnsembleAccess } from "@/lib/ensemble-auth";

export const dynamic = "force-dynamic";

const MAX_EXPORT_BYTES = 20 * 1024 * 1024;

export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);
  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const exportId = new URL(req.url).searchParams.get("id");
  const db = sql();
  if (exportId) {
    if (!z.string().uuid().safeParse(exportId).success) return json({ error: "not_found" }, 404);
    const [row] = await db<{ data: Buffer; mime: string; label: string; format: string }[]>`
      SELECT data, mime, label, format FROM ensemble_exports WHERE id = ${exportId} AND project_id = ${projectId}`;
    if (!row || !row.data) return json({ error: "not_found" }, 404);
    const safeName = row.label.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40) || "export";
    const ext = row.format.includes("webm") ? "webm" : row.format.includes("mp4") ? "m4a" : "wav";
    return new Response(new Uint8Array(row.data), {
      status: 200,
      headers: {
        "Content-Type": row.mime || "audio/wav",
        "Content-Disposition": `attachment; filename="${safeName}.${ext}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  const items = await db`
    SELECT id, format, label, mime, size_bytes, duration_ms, created_by, created_at::text
    FROM ensemble_exports WHERE project_id = ${projectId} ORDER BY created_at DESC LIMIT 30`;
  return json({ items });
}

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);
  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);
  if (!canEditMix(access)) return json({ error: "forbidden" }, 403);

  const url = new URL(req.url);
  const format = (url.searchParams.get("format") ?? "wav-16").slice(0, 24);
  const label = cleanText(url.searchParams.get("label") ?? "Mix", 60);
  const durationMs = Math.max(0, Math.min(3_600_000, Number(url.searchParams.get("durationMs") ?? 0) | 0));
  const mime = (req.headers.get("content-type") ?? "audio/wav").split(";")[0].trim();

  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > MAX_EXPORT_BYTES) return json({ error: "too_large" }, 413);

  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX_EXPORT_BYTES) return json({ error: "too_large" }, 413);

  const [row] = await sql()<{ id: string }[]>`
    INSERT INTO ensemble_exports (project_id, format, label, mime, size_bytes, data, duration_ms, created_by)
    VALUES (${projectId}, ${format}, ${label}, ${mime}, ${buf.length}, ${buf}, ${durationMs}, ${user.id})
    RETURNING id`;
  return json({ ok: true, id: row.id });
}
