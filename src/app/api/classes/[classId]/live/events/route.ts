import { z } from "zod";
import { guard } from "@/lib/api";
import { sql } from "@/lib/db";
import { getClassAccess } from "@/lib/class-auth";
import { subscribeRoom } from "@/lib/live-hub";

export const dynamic = "force-dynamic";

type ClassSignal = {
  id: number;
  from_user_id: string;
  to_user_id: string | null;
  kind: string;
  payload: Record<string, unknown>;
  created_at: string;
  sender_name: string;
};

type ClassParticipant = {
  user_id: string;
  role: string;
  mode: string;
  hand_raised: boolean;
  mic_allowed: boolean;
  display_name: string;
  avatar_data: string | null;
};

type ClassRoomSnapshot = {
  ended: boolean;
  tempoBpm: number;
  participants: ClassParticipant[];
  recentSignals: ClassSignal[];
};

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
  // Hai tín hiệu ghi gần như cùng lúc có thể hiện ra không đúng thứ tự mã: lọc trùng bằng danh sách đã gửi, không bằng mã lớn nhất
  const startAfter = lastId;
  const seenIds = new Set<number>();
  const enc = new TextEncoder();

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

      const send = (event: string, data: unknown, id?: number) => {
        if (closed) return;
        try {
          const lines = [];
          if (id !== undefined) lines.push(`id: ${id}`);
          lines.push(`event: ${event}`);
          lines.push(`data: ${JSON.stringify(data)}`);
          controller.enqueue(enc.encode(lines.join("\n") + "\n\n"));
        } catch {
          cleanup();
        }
      };

      // Catch up missed signals if client reconnected with lastId > 0
      if (lastId > 0) {
        try {
          const missed = await db<ClassSignal[]>`
            SELECT s.id::float8 AS id, s.from_user_id, s.to_user_id, s.kind, s.payload, s.created_at::text,
              COALESCE(NULLIF(trim(p.display_name), ''), 'Thành viên') AS sender_name
            FROM class_live_signals s
            JOIN profiles p ON p.user_id = s.from_user_id
            WHERE s.session_id = ${session.id}
              AND s.id > ${lastId}
              AND (s.to_user_id IS NULL OR s.to_user_id = ${user.id})
              AND s.from_user_id <> ${user.id}
            ORDER BY s.id ASC LIMIT 50`;
          for (const s of missed) {
            seenIds.add(s.id);
            if (s.id > lastId) lastId = s.id;
            send("signal", s, s.id);
          }
        } catch {
          /* ignore */
        }
      }

      unsubscribe = subscribeRoom<ClassRoomSnapshot>(
        `class:${session.id}`,
        {
          intervalMs: 1200,
          fetchSnapshot: async () => {
            const [ses] = await db<{ status: string; tempo_bpm: number }[]>`
              SELECT status, tempo_bpm FROM class_live_sessions WHERE id = ${session.id}`;
            if (!ses || ses.status !== "open") {
              return { ended: true, tempoBpm: 90, participants: [], recentSignals: [] };
            }
            const [sigs, parts] = await Promise.all([
              db<ClassSignal[]>`
                SELECT s.id::float8 AS id, s.from_user_id, s.to_user_id, s.kind, s.payload, s.created_at::text,
                  COALESCE(NULLIF(trim(p.display_name), ''), 'Thành viên') AS sender_name
                FROM class_live_signals s
                JOIN profiles p ON p.user_id = s.from_user_id
                WHERE s.session_id = ${session.id}
                  AND s.created_at >= now() - interval '15 seconds'
                ORDER BY s.id ASC LIMIT 120`,
              db<ClassParticipant[]>`
                SELECT lp.user_id, lp.role, lp.mode, lp.hand_raised, lp.mic_allowed,
                  COALESCE(NULLIF(trim(p.display_name), ''), 'Học viên #' || substr(lp.user_id, 1, 4)) AS display_name,
                  p.avatar_data
                FROM class_live_participants lp
                JOIN profiles p ON p.user_id = lp.user_id
                WHERE lp.session_id = ${session.id} AND lp.last_seen_at >= now() - interval '90 seconds'
                ORDER BY (lp.role = 'teacher') DESC, lp.hand_raised DESC, lp.mic_allowed DESC, lp.joined_at ASC`,
            ]);
            return { ended: false, tempoBpm: ses.tempo_bpm, participants: parts, recentSignals: sigs };
          },
        },
        (snap) => {
          if (closed) return;
          if (snap.ended) {
            send("ended", { sessionId: session.id });
            cleanup();
            return;
          }
          for (const s of snap.recentSignals) {
            if (s.id <= startAfter || seenIds.has(s.id)) continue;
            if (s.from_user_id === user.id) continue;
            if (s.to_user_id !== null && s.to_user_id !== user.id) continue;
            seenIds.add(s.id);
            if (seenIds.size > 400) {
              const first = seenIds.values().next().value;
              if (first !== undefined) seenIds.delete(first);
            }
            if (s.id > lastId) lastId = s.id;
            send("signal", s, s.id);
          }
          send("state", { participants: snap.participants, tempoBpm: snap.tempoBpm });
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
