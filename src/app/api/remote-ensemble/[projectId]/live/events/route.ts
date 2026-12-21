import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { getEnsembleAccess } from "@/lib/ensemble-auth";

export const dynamic = "force-dynamic";

/** Server-Sent Events signaling channel cho phòng WebRTC (audio đi trực tiếp P2P, không qua server). */
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { projectId } = await params;
  const sessionId = new URL(req.url).searchParams.get("sessionId") ?? "";
  if (!z.string().uuid().safeParse(projectId).success || !z.string().uuid().safeParse(sessionId).success) {
    return json({ error: "not_found" }, 404);
  }
  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const db = sql();
  const [sess] = await db<{ id: string }[]>`
    SELECT id FROM ensemble_live_sessions WHERE id = ${sessionId} AND project_id = ${projectId} AND status = 'open'`;
  if (!sess) return json({ error: "not_found" }, 404);

  const [part] = await db<{ status: string }[]>`
    SELECT status FROM ensemble_live_participants WHERE session_id = ${sessionId} AND user_id = ${user.id}`;
  if (!part || part.status !== "active") return json({ error: "forbidden" }, 403);

  const lastEventId = req.headers.get("last-event-id") || new URL(req.url).searchParams.get("afterId") || "";
  const seenIds = new Set<string>();
  const encoder = new TextEncoder();
  let lastSeen = new Date(Date.now() - 5000).toISOString();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown, id?: string) => {
        if (closed) return;
        try {
          const idLine = id ? `id: ${id}\n` : "";
          controller.enqueue(encoder.encode(`${idLine}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      if (lastEventId && z.string().uuid().safeParse(lastEventId).success) {
        const [refRow] = await db<{ created_at: string }[]>`
          SELECT created_at::text FROM ensemble_signals WHERE id = ${lastEventId} AND session_id = ${sessionId}`.catch(() => []);
        if (refRow?.created_at) lastSeen = refRow.created_at;
        seenIds.add(lastEventId);
      }

      send("ready", { serverNowMs: Date.now() });

      const poll = async () => {
        if (closed) return;
        try {
          const [curPart] = await db<{ status: string }[]>`
            SELECT status FROM ensemble_live_participants WHERE session_id = ${sessionId} AND user_id = ${user.id}`;
          if (!curPart || curPart.status !== "active") {
            send("closed", { reason: "not_active" });
            closed = true;
            try { controller.close(); } catch { /* ignore */ }
            return;
          }
          const rows = await db<{
            id: string;
            from_user: string;
            to_user: string | null;
            kind: string;
            payload: Record<string, unknown>;
            created_at: string;
          }[]>`
            SELECT id, from_user, to_user, kind, payload, created_at::text
            FROM ensemble_signals
            WHERE session_id = ${sessionId}
              AND created_at >= ${lastSeen}::timestamptz
              AND (to_user IS NULL OR to_user = ${user.id})
              AND from_user <> ${user.id}
            ORDER BY created_at ASC, id ASC
            LIMIT 40`;
          for (const r of rows) {
            if (seenIds.has(r.id)) continue;
            seenIds.add(r.id);
            if (seenIds.size > 400) {
              const first = seenIds.values().next().value;
              if (first) seenIds.delete(first);
            }
            lastSeen = r.created_at;
            send("signal", r, r.id);
          }
        } catch {
          /* ignore transient poll error */
        }
      };

      const id = setInterval(() => void poll(), 900);
      const keepAlive = setInterval(() => send("ping", { t: Date.now() }), 15000);
      // Close SSE gracefully after 55s so serverless/proxy connections never stall
      const stopTimer = setTimeout(() => {
        closed = true;
        clearInterval(id);
        clearInterval(keepAlive);
        try {
          controller.close();
        } catch {
          /* ignore */
        }
      }, 55_000);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(id);
        clearInterval(keepAlive);
        clearTimeout(stopTimer);
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
