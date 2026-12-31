import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { getEnsembleAccess, getTurnIceServers, isTurnConfigured } from "@/lib/ensemble-auth";

export const dynamic = "force-dynamic";

const MAX_PERFORMERS = 4;
const MAX_LISTENERS = 12;

async function pruneOldSignals() {
  try {
    await sql()`DELETE FROM ensemble_signals WHERE created_at < now() - interval '10 minutes'`;
  } catch {
    /* ignore */
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);
  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const db = sql();
  const [session] = await db<{
    id: string;
    host_id: string;
    mode: string;
    locked: boolean;
    status: string;
    tempo_bpm: number;
    start_at_ms: string | null;
    started_at: string;
  }[]>`
    SELECT id, host_id, mode, locked, status, tempo_bpm, start_at_ms::text, started_at::text
    FROM ensemble_live_sessions
    WHERE project_id = ${projectId} AND status = 'open'
    ORDER BY started_at DESC LIMIT 1`;

  const hasTurn = await isTurnConfigured();

  if (!session) {
    const iceServers = await getTurnIceServers(user.id, { allowTurn: false });
    return json({ session: null, participants: [], iceServers, hasTurn, serverNowMs: Date.now() });
  }

  const participants = await db<{
    user_id: string;
    role: string;
    status: string;
    joined_at: string;
    last_seen_at: string;
    display_name: string;
    avatar_data: string | null;
  }[]>`
    SELECT lp.user_id, lp.role, lp.status, lp.joined_at::text, lp.last_seen_at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(lp.user_id, 1, 4)) AS display_name,
      p.avatar_data
    FROM ensemble_live_participants lp
    JOIN profiles p ON p.user_id = lp.user_id
    WHERE lp.session_id = ${session.id} AND lp.status IN ('active', 'pending')
      -- Hai người chặn nhau thì không thấy và không nghe nhau; riêng chủ phòng thấy đủ người để còn mời ra
      AND (${session.host_id === user.id} OR NOT EXISTS (
        SELECT 1 FROM user_blocks b
        WHERE (b.blocker_id = ${user.id} AND b.blocked_id = lp.user_id) OR (b.blocker_id = lp.user_id AND b.blocked_id = ${user.id})))
    ORDER BY (lp.role = 'performer') DESC, lp.joined_at ASC`;

  const isActive = participants.some((p) => p.user_id === user.id && p.status === "active");
  const iceServers = await getTurnIceServers(user.id, { allowTurn: isActive });

  return json({ session, participants, iceServers, hasTurn, serverNowMs: Date.now() });
}

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), mode: z.enum(["jam", "recital"]).optional(), tempoBpm: z.number().int().min(40).max(220).optional() }),
  z.object({ action: z.literal("join"), sessionId: z.string().uuid(), role: z.enum(["performer", "listener"]).optional() }),
  z.object({ action: z.literal("approve"), sessionId: z.string().uuid(), userId: z.string().min(1) }),
  z.object({ action: z.literal("kick"), sessionId: z.string().uuid(), userId: z.string().min(1) }),
  z.object({ action: z.literal("lock"), sessionId: z.string().uuid(), locked: z.boolean() }),
  z.object({ action: z.literal("countIn"), sessionId: z.string().uuid(), tempoBpm: z.number().int().min(40).max(220).optional() }),
  z.object({ action: z.literal("end"), sessionId: z.string().uuid() }),
  z.object({ action: z.literal("leave"), sessionId: z.string().uuid() }),
  z.object({
    action: z.literal("signal"),
    sessionId: z.string().uuid(),
    toUser: z.string().nullable().optional(),
    kind: z.enum(["offer", "answer", "ice", "applause", "heart"]),
    payload: z.record(z.string(), z.unknown()),
  }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { projectId } = await params;
  if (!z.string().uuid().safeParse(projectId).success) return json({ error: "not_found" }, 404);
  const access = await getEnsembleAccess(projectId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const db = sql();

  if (d.action === "start") {
    if (access.role !== "owner" && access.role !== "editor") return json({ error: "forbidden" }, 403);
    const [prof] = await db<{ is_minor: boolean }[]>`SELECT is_minor FROM profiles WHERE user_id = ${user.id}`;
    if (prof?.is_minor) return json({ error: "minors_cannot_host_live" }, 403);
    void pruneOldSignals();
    await db`UPDATE ensemble_live_sessions SET status = 'ended', ended_at = now() WHERE project_id = ${projectId} AND status = 'open'`;
    const [sess] = await db<{ id: string }[]>`
      INSERT INTO ensemble_live_sessions (project_id, host_id, mode, tempo_bpm, status)
      VALUES (${projectId}, ${user.id}, ${d.mode ?? "jam"}, ${d.tempoBpm ?? 96}, 'open')
      RETURNING id`;
    await db`
      INSERT INTO ensemble_live_participants (session_id, user_id, role, status)
      VALUES (${sess.id}, ${user.id}, 'performer', 'active')`;
    await db`INSERT INTO ensemble_live_events (session_id, user_id, event) VALUES (${sess.id}, ${user.id}, 'session_started')`;
    return json({ ok: true, sessionId: sess.id });
  }

  const [sess] = await db<{ id: string; host_id: string; mode: string; locked: boolean; status: string }[]>`
    SELECT id, host_id, mode, locked, status FROM ensemble_live_sessions WHERE id = ${d.sessionId} AND project_id = ${projectId}`;
  if (!sess || sess.status !== "open") return json({ error: "not_found" }, 404);
  const isHost = sess.host_id === user.id || access.role === "owner";

  if (d.action === "join") {
    if (sess.locked && !isHost) return json({ error: "room_locked" }, 403);
    const [prev] = await db<{ status: string }[]>`
      SELECT status FROM ensemble_live_participants WHERE session_id = ${sess.id} AND user_id = ${user.id}`;
    if (prev?.status === "kicked") return json({ error: "kicked" }, 403);
    const reqRole = sess.mode === "recital" && !isHost ? "listener" : (d.role ?? (access.role === "listener" ? "listener" : "performer"));
    const [counts] = await db<{ performers: number; listeners: number }[]>`
      SELECT
        count(*) FILTER (WHERE role = 'performer' AND status = 'active')::int AS performers,
        count(*) FILTER (WHERE role = 'listener' AND status = 'active')::int AS listeners
      FROM ensemble_live_participants WHERE session_id = ${sess.id} AND user_id <> ${user.id}`;
    if (reqRole === "performer" && (counts?.performers ?? 0) >= MAX_PERFORMERS) {
      return json({ error: "performers_full" }, 409);
    }
    if (reqRole === "listener" && (counts?.listeners ?? 0) >= MAX_LISTENERS) {
      return json({ error: "listeners_full" }, 409);
    }
    const nextStatus = isHost ? "active" : "pending";
    await db`
      INSERT INTO ensemble_live_participants (session_id, user_id, role, status, last_seen_at)
      VALUES (${sess.id}, ${user.id}, ${reqRole}, ${nextStatus}, now())
      ON CONFLICT (session_id, user_id) DO UPDATE SET
        role = CASE WHEN ensemble_live_participants.status = 'kicked' THEN ensemble_live_participants.role ELSE ${reqRole} END,
        status = CASE WHEN ensemble_live_participants.status = 'kicked' THEN 'kicked' ELSE ${nextStatus} END,
        last_seen_at = now()`;
    await db`INSERT INTO ensemble_live_events (session_id, user_id, event) VALUES (${sess.id}, ${user.id}, ${nextStatus === "active" ? "joined" : "join_requested"})`;
    return json({ ok: true, status: nextStatus, role: reqRole });
  }

  if (d.action === "leave") {
    // Người bị đuổi không được "rời" để xóa dấu rồi xin vào lại
    const left = await db`
      UPDATE ensemble_live_participants SET status = 'left'
      WHERE session_id = ${sess.id} AND user_id = ${user.id} AND status IN ('active', 'pending') RETURNING user_id`;
    if (left.length) await db`INSERT INTO ensemble_live_events (session_id, user_id, event) VALUES (${sess.id}, ${user.id}, 'left')`;
    return json({ ok: true });
  }

  if (d.action === "signal") {
    const [sender] = await db<{ status: string }[]>`
      SELECT status FROM ensemble_live_participants WHERE session_id = ${sess.id} AND user_id = ${user.id}`;
    if (!sender || sender.status !== "active") return json({ error: "forbidden" }, 403);
    if (d.toUser) {
      const [recip] = await db<{ status: string }[]>`
        SELECT status FROM ensemble_live_participants WHERE session_id = ${sess.id} AND user_id = ${d.toUser}`;
      if (!recip || recip.status !== "active") return json({ error: "recipient_not_active" }, 403);
      const [blocked] = await db`
        SELECT 1 FROM user_blocks
        WHERE (blocker_id = ${user.id} AND blocked_id = ${d.toUser}) OR (blocker_id = ${d.toUser} AND blocked_id = ${user.id})`;
      if (blocked) return json({ error: "recipient_not_active" }, 403);
    }
    await db`
      INSERT INTO ensemble_signals (session_id, from_user, to_user, kind, payload)
      VALUES (${sess.id}, ${user.id}, ${d.toUser ?? null}, ${d.kind}, ${JSON.stringify(d.payload)}::text::jsonb)`;
    void pruneOldSignals();
    return json({ ok: true });
  }

  if (!isHost) return json({ error: "forbidden" }, 403);

  if (d.action === "approve") {
    // Khóa phòng để hai lượt duyệt cùng lúc không vượt giới hạn chỗ
    const res = await db.begin(async (tx) => {
      await tx`SELECT 1 FROM ensemble_live_sessions WHERE id = ${sess.id} FOR UPDATE`;
      const [p] = await tx<{ role: string }[]>`
        SELECT role FROM ensemble_live_participants WHERE session_id = ${sess.id} AND user_id = ${d.userId} AND status = 'pending'`;
      if (!p) return "none";
      const [c] = await tx<{ n: number }[]>`
        SELECT count(*)::int AS n FROM ensemble_live_participants WHERE session_id = ${sess.id} AND role = ${p.role} AND status = 'active'`;
      if (c.n >= (p.role === "performer" ? MAX_PERFORMERS : MAX_LISTENERS)) return "full";
      await tx`UPDATE ensemble_live_participants SET status = 'active', last_seen_at = now() WHERE session_id = ${sess.id} AND user_id = ${d.userId}`;
      return p.role;
    });
    if (res === "full") return json({ error: "room_full" }, 409);
    if (res === "none") return json({ ok: true });
    await db`INSERT INTO ensemble_live_events (session_id, user_id, event) VALUES (${sess.id}, ${d.userId}, 'approved')`;
    return json({ ok: true });
  }
  if (d.action === "kick") {
    await db`UPDATE ensemble_live_participants SET status = 'kicked' WHERE session_id = ${sess.id} AND user_id = ${d.userId}`;
    await db`INSERT INTO ensemble_live_events (session_id, user_id, event) VALUES (${sess.id}, ${d.userId}, 'kicked')`;
    return json({ ok: true });
  }
  if (d.action === "lock") {
    await db`UPDATE ensemble_live_sessions SET locked = ${d.locked} WHERE id = ${sess.id}`;
    return json({ ok: true });
  }
  if (d.action === "countIn") {
    const startAtMs = Date.now() + 3000;
    await db`UPDATE ensemble_live_sessions SET start_at_ms = ${startAtMs}, tempo_bpm = COALESCE(${d.tempoBpm ?? null}, tempo_bpm) WHERE id = ${sess.id}`;
    await db`
      INSERT INTO ensemble_signals (session_id, from_user, to_user, kind, payload)
      VALUES (${sess.id}, ${user.id}, NULL, 'count_in', ${JSON.stringify({ startAtMs, tempoBpm: d.tempoBpm ?? null })}::text::jsonb)`;
    return json({ ok: true, startAtMs });
  }
  if (d.action === "end") {
    await db`UPDATE ensemble_live_sessions SET status = 'ended', ended_at = now() WHERE id = ${sess.id}`;
    await db`
      INSERT INTO ensemble_signals (session_id, from_user, to_user, kind, payload)
      VALUES (${sess.id}, ${user.id}, NULL, 'session_ended', '{}'::jsonb)`;
    await db`INSERT INTO ensemble_live_events (session_id, user_id, event) VALUES (${sess.id}, ${user.id}, 'session_ended')`;
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
