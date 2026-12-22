import { audioResponse, parseRange } from "@/lib/audio-response";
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

  // Stream chunk-by-chunk from PostgreSQL without merging entire file into RAM.
  const meta = await db<{ chunk_index: number; size_bytes: number }[]>`
    SELECT chunk_index, size_bytes FROM ensemble_take_chunks
    WHERE take_id = ${takeId} ORDER BY chunk_index ASC`;

  if (meta.length > 0) {
    const totalSize = meta.reduce((acc, c) => acc + c.size_bytes, 0);
    const range = parseRange(req.headers.get("range"), totalSize);
    if (range === "invalid") {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${totalSize}` } });
    }
    const start = range ? range.start : 0;
    const end = range ? range.end : totalSize - 1;
    const length = end - start + 1;

    const slicePlan: { chunkIndex: number; offsetInChunk: number; takeLen: number }[] = [];
    let cursor = 0;
    for (const c of meta) {
      const cStart = cursor;
      const cEnd = cursor + c.size_bytes - 1;
      cursor += c.size_bytes;
      if (cEnd < start || cStart > end) continue;
      const lo = Math.max(start, cStart) - cStart;
      const hi = Math.min(end, cEnd) - cStart;
      slicePlan.push({ chunkIndex: c.chunk_index, offsetInChunk: lo, takeLen: hi - lo + 1 });
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for (const p of slicePlan) {
            // PostgreSQL substring uses 1-based indexing
            const [row] = await db<{ part: Buffer }[]>`
              SELECT substring(data FROM ${p.offsetInChunk + 1} FOR ${p.takeLen}) AS part
              FROM ensemble_take_chunks
              WHERE take_id = ${takeId} AND chunk_index = ${p.chunkIndex}`;
            if (row?.part) controller.enqueue(new Uint8Array(row.part));
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    const headers: Record<string, string> = {
      "Content-Type": take.mime || "audio/webm",
      "Content-Length": String(length),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    };
    if (range) headers["Content-Range"] = `bytes ${start}-${end}/${totalSize}`;
    return new Response(stream, { status: range ? 206 : 200, headers });
  }

  if (take.recording_id) {
    const [rec] = await db<{ data: Buffer; mime: string }[]>`
      SELECT data, mime FROM recordings WHERE id = ${take.recording_id}`;
    if (rec) {
      return audioResponse(req, rec.data, rec.mime, { "Cache-Control": "private, max-age=3600" });
    }
  }

  return json({ error: "not_found" }, 404);
}
