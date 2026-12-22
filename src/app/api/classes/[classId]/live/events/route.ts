import { z } from "zod";
import { guard } from "@/lib/api";
import { sql } from "@/lib/db";
import { getClassAccess } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return new Response("not_found", { status: 404 });

  const access = await getClassAccess(classId, user.id);
  if (!access) return new Response("not_found", { status: 404 });

  const db = sql();
  const [session] = await db<{ id: string }[]>`
    SELECT id FROM class_live_sessions WHERE class_id = ${classId} AND status = 'open' ORDER BY started_at DESC LIMIT 1`;
  if (!session) return new Response("no_session", { status: 404 });

  const url = new URL(req.url);
  let lastId = Number(req.headers.get("last-event-id") ?? url.searchParams.get("after") ?? 0) || 0;
  const seenIds = new Set<number>();
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: unknown, id?: number) => {
        if (closed) return;
        const lines = [];
        if (id !== undefined) lines.push(`id: ${id}`);
        lines.push(`event: ${event}`);
        lines.push(`data: ${JSON.stringify(data)}`);
        controller.enqueue(enc.encode(lines.join("\n") + "\n\n"));
      };

      const poll = async () => {
        if (closed) return;
        try {
          const [ses] = await db<{ status: string; tempo_bpm: number }[]>`
            SELECT status, tempo_bpm FROM class_live_sessions WHERE id = ${session.id}`;
          if (!ses || ses.status !== "open") {
            send("ended", { sessionId: session.id });
            closed = true;
            controller.close();
            return;
          }

          const [sigs, parts] = await Promise.all([
            db<{
              id: number;
              from_user_id: string;
              to_user_id: string | null;
              kind: string;
              payload: Record<string, unknown>;
              created_at: string;
              sender_name: string;
            }[]>`
              SELECT s.id, s.from_user_id, s.to_user_id, s.kind, s.payload, s.created_at::text,
                COALESCE(NULLIF(trim(p.display_name), ''), 'Thành viên') AS sender_name
              FROM class_live_signals s
              JOIN profiles p ON p.user_id = s.from_user_id
              WHERE s.session_id = ${session.id}
                AND s.id > ${lastId}
                AND (s.to_user_id IS NULL OR s.to_user_id = ${user.id})
                AND s.from_user_id <> ${user.id}
              ORDER BY s.id ASC LIMIT 50`,
            db<{
              user_id: string;
              role: string;
              mode: string;
              hand_raised: boolean;
              mic_allowed: boolean;
              display_name: string;
              avatar_data: string | null;
            }[]>`
              SELECT lp.user_id, lp.role, lp.mode, lp.hand_raised, lp.mic_allowed,
                COALESCE(NULLIF(trim(p.display_name), ''), 'Học viên #' || substr(lp.user_id, 1, 4)) AS display_name,
                p.avatar_data
              FROM class_live_participants lp
              JOIN profiles p ON p.user_id = lp.user_id
              WHERE lp.session_id = ${session.id} AND lp.last_seen_at >= now() - interval '90 seconds'
              ORDER BY (lp.role = 'teacher') DESC, lp.hand_raised DESC, lp.mic_allowed DESC, lp.joined_at ASC`,
          ]);

          for (const s of sigs) {
            if (seenIds.has(s.id)) continue;
            seenIds.add(s.id);
            if (s.id > lastId) lastId = s.id;
            send("signal", s, s.id);
          }
          send("state", { participants: parts, tempoBpm: ses.tempo_bpm });
        } catch {
          /* ignore transient poll error */
        }
      };

      await poll();
      const iv = setInterval(() => void poll(), 1200);
      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(iv);
        try {
          controller.close();
        } catch {
          /* ignore */
        }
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
