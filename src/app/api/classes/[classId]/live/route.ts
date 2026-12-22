import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { getClassAccess, logClassAudit } from "@/lib/class-auth";
import { getTurnIceServers, isTurnConfigured } from "@/lib/ensemble-auth";
import { cleanText } from "@/lib/invite";
import { bumpRoom } from "@/lib/live-hub";

export const dynamic = "force-dynamic";

async function pruneOldSignals() {
  try {
    await sql()`DELETE FROM class_live_signals WHERE kind IN ('offer', 'answer', 'ice') AND created_at < now() - interval '15 minutes'`;
  } catch {
    /* ignore */
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return json({ error: "not_found" }, 404);

  const access = await getClassAccess(classId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const db = sql();
  const [cls] = await db<{ id: string; name: string }[]>`SELECT id, name FROM classes WHERE id = ${classId}`;
  const [session] = await db<{
    id: string;
    host_id: string;
    title: string;
    status: string;
    tempo_bpm: number;
    started_at: string;
  }[]>`
    SELECT id, host_id, title, status, tempo_bpm, started_at::text
    FROM class_live_sessions
    WHERE class_id = ${classId} AND status = 'open'
    ORDER BY started_at DESC LIMIT 1`;

  const hasTurn = await isTurnConfigured();
  if (!session) {
    const iceServers = await getTurnIceServers(user.id, { allowTurn: false });
    return json({ classInfo: cls, session: null, participants: [], messages: [], isStaff: access.isStaff, readOnly: access.readOnly, iceServers, hasTurn });
  }

  const [participants, messages] = await Promise.all([
    db<{
      user_id: string;
      role: string;
      mode: string;
      hand_raised: boolean;
      mic_allowed: boolean;
      last_seen_at: string;
      display_name: string;
      avatar_data: string | null;
    }[]>`
      SELECT lp.user_id, lp.role, lp.mode, lp.hand_raised, lp.mic_allowed, lp.last_seen_at::text,
        COALESCE(NULLIF(trim(p.display_name), ''), 'Học viên #' || substr(lp.user_id, 1, 4)) AS display_name,
        p.avatar_data
      FROM class_live_participants lp
      JOIN profiles p ON p.user_id = lp.user_id
      WHERE lp.session_id = ${session.id} AND lp.last_seen_at >= now() - interval '90 seconds'
      ORDER BY (lp.role = 'teacher') DESC, lp.hand_raised DESC, lp.mic_allowed DESC, lp.joined_at ASC`,
    db<{
      id: number;
      from_user_id: string;
      kind: string;
      payload: Record<string, unknown>;
      created_at: string;
      sender_name: string;
    }[]>`
      SELECT s.id, s.from_user_id, s.kind, s.payload, s.created_at::text,
        COALESCE(NULLIF(trim(p.display_name), ''), 'Thành viên') AS sender_name
      FROM class_live_signals s
      JOIN profiles p ON p.user_id = s.from_user_id
      WHERE s.session_id = ${session.id} AND s.kind IN ('chat', 'feedback')
        AND (s.to_user_id IS NULL OR s.to_user_id = ${user.id} OR s.from_user_id = ${user.id})
      ORDER BY s.id DESC LIMIT 40`,
  ]);

  const inRoom = participants.some((p) => p.user_id === user.id);
  const iceServers = await getTurnIceServers(user.id, { allowTurn: inRoom });

  return json({
    classInfo: cls,
    session,
    participants,
    messages: messages.reverse(),
    isStaff: access.isStaff,
    readOnly: access.readOnly,
    iceServers,
    hasTurn,
  });
}

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), title: z.string().trim().min(2).max(100).optional(), tempoBpm: z.number().int().min(40).max(200).optional() }),
  z.object({ action: z.literal("end") }),
  z.object({ action: z.literal("join") }),
  z.object({ action: z.literal("leave") }),
  z.object({ action: z.literal("heartbeat") }),
  z.object({ action: z.literal("setMode"), mode: z.enum(["listen", "practice", "live"]) }),
  z.object({ action: z.literal("raiseHand"), raised: z.boolean() }),
  z.object({ action: z.literal("callStudent"), targetUserId: z.string().min(1).max(200), allowMic: z.boolean() }),
  z.object({ action: z.literal("muteAll") }),
  z.object({ action: z.literal("setTempo"), tempoBpm: z.number().int().min(40).max(200) }),
  z.object({
    action: z.literal("signal"),
    kind: z.enum(["offer", "answer", "ice", "chat", "feedback"]),
    toUserId: z.string().max(200).optional(),
    payload: z.record(z.string(), z.unknown()),
  }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return json({ error: "not_found" }, 404);

  const access = await getClassAccess(classId, user.id);
  if (!access) return json({ error: "not_found" }, 404);

  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const db = sql();

  if (d.action === "start") {
    if (!access.isStaff || access.readOnly) return json({ error: "forbidden" }, 403);
    const title = cleanText(d.title ?? "Buổi học trực tiếp", 100) || "Buổi học trực tiếp";
    const bpm = d.tempoBpm ?? 88;
    await db`UPDATE class_live_sessions SET status = 'ended', ended_at = now() WHERE class_id = ${classId} AND status = 'open'`;
    const [ses] = await db<{ id: string }[]>`
      INSERT INTO class_live_sessions (class_id, host_id, title, status, tempo_bpm)
      VALUES (${classId}, ${user.id}, ${title}, 'open', ${bpm})
      RETURNING id`;
    await db`
      INSERT INTO class_live_participants (session_id, user_id, role, mode, hand_raised, mic_allowed)
      VALUES (${ses.id}, ${user.id}, 'teacher', 'live', false, true)
      ON CONFLICT (session_id, user_id) DO UPDATE SET role = 'teacher', mode = 'live', mic_allowed = true, last_seen_at = now()`;
    await logClassAudit(classId, user.id, "live_session_started", ses.id, { title });
    return json({ ok: true, sessionId: ses.id });
  }

  const [session] = await db<{ id: string; host_id: string }[]>`
    SELECT id, host_id FROM class_live_sessions WHERE class_id = ${classId} AND status = 'open' ORDER BY started_at DESC LIMIT 1`;
  if (!session) return json({ error: "no_active_session" }, 404);

  if (d.action === "end") {
    if (!access.isStaff) return json({ error: "forbidden" }, 403);
    await db`UPDATE class_live_sessions SET status = 'ended', ended_at = now() WHERE id = ${session.id}`;
    await logClassAudit(classId, user.id, "live_session_ended", session.id);
    return json({ ok: true });
  }

  if (d.action === "join") {
    const role = access.isStaff ? "teacher" : "student";
    const mode = access.isStaff ? "live" : "listen";
    const micAllowed = access.isStaff;
    await db`
      INSERT INTO class_live_participants (session_id, user_id, role, mode, hand_raised, mic_allowed, last_seen_at)
      VALUES (${session.id}, ${user.id}, ${role}, ${mode}, false, ${micAllowed}, now())
      ON CONFLICT (session_id, user_id) DO UPDATE SET
        role = ${role},
        mic_allowed = CASE WHEN ${access.isStaff} THEN true ELSE class_live_participants.mic_allowed END,
        last_seen_at = now()`;
    const [last] = await db<{ id: string }[]>`SELECT COALESCE(max(id), 0) AS id FROM class_live_signals WHERE session_id = ${session.id}`;
    return json({ ok: true, sessionId: session.id, role, lastSignalId: Number(last.id) });
  }

  if (d.action === "leave") {
    await db`DELETE FROM class_live_participants WHERE session_id = ${session.id} AND user_id = ${user.id}`;
    return json({ ok: true });
  }

  if (d.action === "heartbeat") {
    await db`UPDATE class_live_participants SET last_seen_at = now() WHERE session_id = ${session.id} AND user_id = ${user.id}`;
    return json({ ok: true });
  }

  if (d.action === "setMode") {
    const [me] = await db<{ mic_allowed: boolean }[]>`
      SELECT mic_allowed FROM class_live_participants WHERE session_id = ${session.id} AND user_id = ${user.id}`;
    if (!me) return json({ error: "not_in_room" }, 403);
    if (d.mode === "live" && !access.isStaff && !me.mic_allowed) {
      return json({ error: "mic_not_allowed" }, 403);
    }
    await db`
      UPDATE class_live_participants
      SET mode = ${d.mode}, hand_raised = CASE WHEN ${d.mode === "live"} THEN false ELSE hand_raised END, last_seen_at = now()
      WHERE session_id = ${session.id} AND user_id = ${user.id}`;
    return json({ ok: true, mode: d.mode });
  }

  if (d.action === "raiseHand") {
    await db`
      UPDATE class_live_participants SET hand_raised = ${d.raised}, last_seen_at = now()
      WHERE session_id = ${session.id} AND user_id = ${user.id}`;
    return json({ ok: true, raised: d.raised });
  }

  if (d.action === "callStudent") {
    if (!access.isStaff) return json({ error: "forbidden" }, 403);
    await db`
      UPDATE class_live_participants
      SET mic_allowed = ${d.allowMic},
          hand_raised = false,
          mode = ${d.allowMic ? "live" : "listen"}
      WHERE session_id = ${session.id} AND user_id = ${d.targetUserId} AND role = 'student'`;
    return json({ ok: true });
  }

  if (d.action === "muteAll") {
    if (!access.isStaff) return json({ error: "forbidden" }, 403);
    await db`
      UPDATE class_live_participants
      SET mic_allowed = false, mode = CASE WHEN mode = 'live' THEN 'listen' ELSE mode END
      WHERE session_id = ${session.id} AND role = 'student'`;
    return json({ ok: true });
  }

  if (d.action === "setTempo") {
    if (!access.isStaff) return json({ error: "forbidden" }, 403);
    await db`UPDATE class_live_sessions SET tempo_bpm = ${d.tempoBpm} WHERE id = ${session.id}`;
    bumpRoom(`class:${session.id}`);
    return json({ ok: true });
  }

  if (d.action === "signal") {
    const [me] = await db<{ user_id: string }[]>`
      SELECT user_id FROM class_live_participants WHERE session_id = ${session.id} AND user_id = ${user.id}`;
    if (!me) return json({ error: "not_in_room" }, 403);

    if (d.kind === "offer" || d.kind === "answer" || d.kind === "ice") {
      if (!d.toUserId || d.toUserId === user.id) return json({ error: "bad_request" }, 400);
      const [rec] = await db<{ user_id: string }[]>`
        SELECT user_id FROM class_live_participants WHERE session_id = ${session.id} AND user_id = ${d.toUserId}`;
      if (!rec) return json({ error: "recipient_offline" }, 404);
      if (Math.random() < 0.05) void pruneOldSignals();
    }

    const cleanPayload =
      d.kind === "chat" || d.kind === "feedback"
        ? { text: cleanText(String(d.payload?.text ?? ""), 300) }
        : d.payload;

    if ((d.kind === "chat" || d.kind === "feedback") && !String((cleanPayload as { text?: string }).text ?? "").trim()) {
      return json({ error: "empty_message" }, 400);
    }

    await db`
      INSERT INTO class_live_signals (session_id, from_user_id, to_user_id, kind, payload)
      VALUES (${session.id}, ${user.id}, ${d.toUserId ?? null}, ${d.kind}, ${JSON.stringify(cleanPayload)}::text::jsonb)`;
    bumpRoom(`class:${session.id}`);
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
