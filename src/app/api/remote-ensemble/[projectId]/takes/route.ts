import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { cleanPublic } from "@/lib/invite";
import { getEnsembleAccess, getEnsembleLimits } from "@/lib/ensemble-auth";
import { readBodyLimited } from "@/lib/read-body-limited";

export const dynamic = "force-dynamic";

const ALLOWED_MIMES = new Set(["audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/mpeg"]);
const MAX_CHUNK_BYTES = 1536 * 1024; // 1.5 MB ceiling per chunk (client uploads 1 MB chunks)

const initSchema = z.object({
  action: z.literal("init"),
  partId: z.string().uuid(),
  mime: z.string().max(40),
  durationMs: z.number().int().min(100).max(600_000),
  sizeBytes: z.number().int().min(1),
  tempoBpm: z.number().int().min(30).max(240).optional(),
  countInMs: z.number().int().min(0).max(3_600_000).optional(),
  latencyMs: z.number().int().min(-500).max(1000).optional(),
  peaks: z.array(z.number().min(0).max(100)).max(4000).optional(),
  note: z.string().max(200).optional(),
});

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("finish"), takeId: z.string().uuid(), countInMs: z.number().int().min(0).max(3_600_000).optional() }),
  z.object({ action: z.literal("select"), takeId: z.string().uuid() }),
  z.object({ action: z.literal("note"), takeId: z.string().uuid(), note: z.string().max(200) }),
  z.object({ action: z.literal("delete"), takeId: z.string().uuid() }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);

  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);
  if (access.role === "listener" || access.projectStatus !== "open") return json({ error: "forbidden" }, 403);

  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  const db = sql();

  // Chunk binary upload: ?takeId=...&chunkIndex=...
  if (!ct.includes("application/json")) {
    const url = new URL(req.url);
    const takeId = url.searchParams.get("takeId") ?? "";
    const chunkIndex = Number(url.searchParams.get("chunkIndex") ?? -1);
    if (!z.string().uuid().safeParse(takeId).success || !Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 100) {
      return json({ error: "bad_request" }, 400);
    }
    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (contentLength > MAX_CHUNK_BYTES) return json({ error: "chunk_too_large" }, 413);

    const [take] = await db<{ id: string; user_id: string; upload_complete: boolean; size_bytes: number }[]>`
      SELECT id, user_id, upload_complete, size_bytes FROM ensemble_takes WHERE id = ${takeId} AND project_id = ${projectId}`;
    if (!take || take.user_id !== user.id || take.upload_complete) return json({ error: "forbidden" }, 403);

    const maxChunks = Math.max(1, Math.ceil(take.size_bytes / (1024 * 1024)));
    if (chunkIndex >= maxChunks) return json({ error: "chunk_index_out_of_range" }, 400);

    const buf = await readBodyLimited(req, MAX_CHUNK_BYTES);
    if (!buf || buf.length === 0) return json({ error: buf === null ? "chunk_too_large" : "empty_chunk" }, buf === null ? 413 : 400);

    const [existingSum] = await db<{ total: number }[]>`
      SELECT COALESCE(sum(size_bytes), 0)::int AS total FROM ensemble_take_chunks
      WHERE take_id = ${takeId} AND chunk_index <> ${chunkIndex}`;
    if ((existingSum?.total ?? 0) + buf.length > Math.max(take.size_bytes + 65536, buf.length)) {
      return json({ error: "declared_size_exceeded" }, 413);
    }

    await db`
      INSERT INTO ensemble_take_chunks (take_id, chunk_index, data, size_bytes)
      VALUES (${takeId}, ${chunkIndex}, ${buf}, ${buf.length})
      ON CONFLICT (take_id, chunk_index) DO UPDATE SET data = EXCLUDED.data, size_bytes = EXCLUDED.size_bytes`;
    return json({ ok: true, chunkIndex, sizeBytes: buf.length });
  }

  // Init take metadata
  const parsed = initSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const cleanMime = d.mime.split(";")[0].trim().toLowerCase();
  if (!ALLOWED_MIMES.has(cleanMime)) return json({ error: "unsupported_media_type" }, 415);

  const limits = await getEnsembleLimits();
  if (d.sizeBytes > limits.takeMaxBytes) return json({ error: "take_too_large", maxBytes: limits.takeMaxBytes }, 413);
  if (d.durationMs > limits.takeMaxMs) return json({ error: "take_too_long", maxMs: limits.takeMaxMs }, 400);

  const [part] = await db<{ id: string; assigned_user_id: string | null }[]>`
    SELECT id, assigned_user_id FROM ensemble_parts WHERE id = ${d.partId} AND project_id = ${projectId}`;
  if (!part) return json({ error: "not_found" }, 404);
  if (access.role === "performer" && part.assigned_user_id && part.assigned_user_id !== user.id) {
    return json({ error: "part_assigned_to_other" }, 403);
  }

  // Prune abandoned incomplete takes older than 24 hours so they never consume quota forever.
  await db.begin(async (tx) => {
    await tx`DELETE FROM ensemble_take_chunks WHERE take_id IN (SELECT id FROM ensemble_takes WHERE upload_complete = false AND created_at < now() - interval '24 hours')`;
    await tx`DELETE FROM ensemble_takes WHERE upload_complete = false AND created_at < now() - interval '24 hours'`;
  }).catch(() => undefined);

  const [projUsed] = await db<{ total: number }[]>`
    SELECT COALESCE(sum(size_bytes), 0)::int AS total FROM ensemble_takes WHERE project_id = ${projectId} AND upload_complete = true`;
  if ((projUsed?.total ?? 0) + d.sizeBytes > limits.projectMaxBytes) {
    return json({ error: "project_quota_exceeded" }, 409);
  }
  const [userUsed] = await db<{ total: number }[]>`
    SELECT COALESCE(sum(size_bytes), 0)::int AS total FROM ensemble_takes WHERE user_id = ${user.id} AND upload_complete = true`;
  if ((userUsed?.total ?? 0) + d.sizeBytes > limits.userMaxBytes) {
    return json({ error: "user_quota_exceeded" }, 409);
  }

  const [row] = await db<{ id: string }[]>`
    INSERT INTO ensemble_takes (project_id, part_id, user_id, mime, duration_ms, size_bytes, tempo_bpm, latency_ms, peaks, note, upload_complete)
    VALUES (
      ${projectId}, ${d.partId}, ${user.id}, ${cleanMime}, ${d.durationMs}, ${d.sizeBytes},
      ${d.tempoBpm ?? null}, ${d.latencyMs ?? 0}, ${JSON.stringify(d.peaks ?? [])}::text::jsonb,
      ${cleanPublic(d.note ?? "", 200)}, false
    )
    RETURNING id`;
  return json({ ok: true, takeId: row.id });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);

  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const db = sql();

  const [take] = await db<{ id: string; part_id: string; user_id: string; duration_ms: number; latency_ms: number }[]>`
    SELECT id, part_id, user_id, duration_ms, latency_ms FROM ensemble_takes WHERE id = ${d.takeId} AND project_id = ${projectId}`;
  if (!take) return json({ error: "not_found" }, 404);

  const canModify = access.role === "owner" || access.role === "editor" || take.user_id === user.id;
  if (!canModify) return json({ error: "forbidden" }, 403);

  if (d.action === "finish") {
    const limits = await getEnsembleLimits();
    const [takeMeta] = await db<{ size_bytes: number; tempo_bpm: number | null; note: string }[]>`
      SELECT size_bytes, tempo_bpm, note FROM ensemble_takes WHERE id = ${d.takeId}`;
    const [projMeta] = await db<{ tempo_bpm: number }[]>`
      SELECT tempo_bpm FROM ensemble_projects WHERE id = ${projectId}`;
    const [sum] = await db<{ total: number }[]>`
      SELECT COALESCE(sum(size_bytes), 0)::int AS total FROM ensemble_take_chunks WHERE take_id = ${d.takeId}`;
    const actualBytes = sum?.total ?? 0;
    const declaredMax = takeMeta?.size_bytes ?? limits.takeMaxBytes;
    if (actualBytes <= 0 || actualBytes > limits.takeMaxBytes || actualBytes > declaredMax + 65536) {
      await db.begin(async (tx) => {
        await tx`DELETE FROM ensemble_take_chunks WHERE take_id = ${d.takeId}`;
        await tx`DELETE FROM ensemble_takes WHERE id = ${d.takeId}`;
      });
      return json({ error: actualBytes <= 0 ? "empty_take" : "take_too_large" }, actualBytes <= 0 ? 400 : 413);
    }
    const tempoMismatch = Boolean(takeMeta?.tempo_bpm && projMeta?.tempo_bpm && Math.abs(takeMeta.tempo_bpm - projMeta.tempo_bpm) > 2);
    await db.begin(async (tx) => {
      await tx`UPDATE ensemble_takes SET upload_complete = true, size_bytes = ${actualBytes} WHERE id = ${d.takeId}`;
      await tx`UPDATE ensemble_takes SET is_selected = false WHERE project_id = ${projectId} AND part_id = ${take.part_id}`;
      await tx`UPDATE ensemble_takes SET is_selected = true WHERE id = ${d.takeId}`;
      // Auto-create a clip on timeline only if tempo matches project tempo and part has no clips yet
      if (!tempoMismatch) {
        const [clipCnt] = await tx<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM ensemble_clips WHERE project_id = ${projectId} AND part_id = ${take.part_id}`;
        if ((clipCnt?.cnt ?? 0) === 0) {
          const skipInMs = Math.min(Math.max(0, take.duration_ms - 100), Math.max(0, take.latency_ms + (d.countInMs ?? 0)));
          await tx`
            INSERT INTO ensemble_clips (project_id, part_id, take_id, start_ms, in_ms, out_ms, gain_db, fade_in_ms, fade_out_ms, muted, sort_order)
            VALUES (${projectId}, ${take.part_id}, ${d.takeId}, 0, ${skipInMs}, ${Math.max(skipInMs + 50, take.duration_ms)}, 0, 10, 10, false, 0)`;
        }
      }
      await tx`UPDATE ensemble_projects SET updated_at = now() WHERE id = ${projectId}`;
    });
    return json({ ok: true, tempoMismatch });
  }

  if (d.action === "select") {
    await db.begin(async (tx) => {
      await tx`UPDATE ensemble_takes SET is_selected = false WHERE project_id = ${projectId} AND part_id = ${take.part_id}`;
      await tx`UPDATE ensemble_takes SET is_selected = true WHERE id = ${d.takeId}`;
    });
    return json({ ok: true });
  }

  if (d.action === "note") {
    await db`UPDATE ensemble_takes SET note = ${cleanPublic(d.note, 200)} WHERE id = ${d.takeId}`;
    return json({ ok: true });
  }

  if (d.action === "delete") {
    await db.begin(async (tx) => {
      await tx`DELETE FROM ensemble_clips WHERE take_id = ${d.takeId}`;
      await tx`DELETE FROM ensemble_take_chunks WHERE take_id = ${d.takeId}`;
      await tx`DELETE FROM ensemble_takes WHERE id = ${d.takeId}`;
    });
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
