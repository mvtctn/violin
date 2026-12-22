import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { getEnsembleAccess } from "@/lib/ensemble-auth";
import { subscribeRoom } from "@/lib/live-hub";

export const dynamic = "force-dynamic";

type EnsembleSignal = {
  id: string;
  from_user: string;
  to_user: string | null;
  kind: string;
  payload: Record<string, unknown>;
  created_at: string;
  created_ms: number;
};

type EnsembleSnapshot = {
  activeUsers: Set<string>;
  recentSignals: EnsembleSignal[];
};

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
  let lastSeenMs = Date.now() - 5000;

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      let unsubscribe: (() => void) | null = null;
      let keepAlive: ReturnType<typeof setInterval> | null = null;
      let stopTimer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (unsubscribe) unsubscribe();
        if (keepAlive) clearInterval(keepAlive);
        if (stopTimer) clearTimeout(stopTimer);
        try {
          controller.close();
        } catch {
          /* ignore */
        }
      };

      const send = (event: string, data: unknown, id?: string) => {
        if (closed) return;
        try {
          const idLine = id ? `id: ${id}\n` : "";
          controller.enqueue(encoder.encode(`${idLine}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };

      if (lastEventId && z.string().uuid().safeParse(lastEventId).success) {
        const [refRow] = await db<{ created_at: string }[]>`
          SELECT created_at::text FROM ensemble_signals WHERE id = ${lastEventId} AND session_id = ${sessionId}`.catch(() => []);
        if (refRow?.created_at) lastSeenMs = Date.parse(refRow.created_at) || lastSeenMs;
        seenIds.add(lastEventId);
      }

      send("ready", { serverNowMs: Date.now() });

      unsubscribe = subscribeRoom<EnsembleSnapshot>(
        `ensemble:${sessionId}`,
        {
          intervalMs: 900,
          fetchSnapshot: async () => {
            const [parts, rows] = await Promise.all([
              db<{ user_id: string }[]>`
                SELECT user_id FROM ensemble_live_participants WHERE session_id = ${sessionId} AND status = 'active'`,
              db<Omit<EnsembleSignal, "created_ms">[]>`
                SELECT id, from_user, to_user, kind, payload, created_at::text
                FROM ensemble_signals
                WHERE session_id = ${sessionId}
                  AND created_at >= now() - interval '15 seconds'
                ORDER BY created_at ASC, id ASC
                LIMIT 100`,
            ]);
            return {
              activeUsers: new Set(parts.map((p) => p.user_id)),
              recentSignals: rows.map((r) => ({ ...r, created_ms: Date.parse(r.created_at) || 0 })),
            };
          },
        },
        (snap) => {
          if (closed) return;
          if (!snap.activeUsers.has(user.id)) {
            send("closed", { reason: "not_active" });
            cleanup();
            return;
          }
          for (const r of snap.recentSignals) {
            if (seenIds.has(r.id) || r.created_ms < lastSeenMs) continue;
            if (r.from_user === user.id) continue;
            if (r.to_user !== null && r.to_user !== user.id) continue;
            seenIds.add(r.id);
            if (seenIds.size > 400) {
              const first = seenIds.values().next().value;
              if (first) seenIds.delete(first);
            }
            if (r.created_ms > lastSeenMs) lastSeenMs = r.created_ms;
            send("signal", r, r.id);
          }
        },
      );

      keepAlive = setInterval(() => send("ping", { t: Date.now() }), 15000);
      stopTimer = setTimeout(cleanup, 55_000);
      req.signal.addEventListener("abort", cleanup);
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
