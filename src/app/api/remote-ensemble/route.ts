import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { makeInviteCode, cleanPublic } from "@/lib/invite";
import { canMinorJoinProject } from "@/lib/ensemble-auth";
import { checkRateLimit, isApprovedTeacher, recordRateLimit } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

const DEFAULT_PARTS = [
  { code: "violin1", label: "Violin 1", instrument: "violin" },
  { code: "violin2", label: "Violin 2", instrument: "violin" },
  { code: "viola", label: "Viola", instrument: "viola" },
  { code: "cello", label: "Cello", instrument: "cello" },
];

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    songId: z.string().min(1).max(60),
    title: z.string().trim().min(2).max(100),
    description: z.string().max(400).optional(),
    tempoBpm: z.number().int().min(40).max(220).optional(),
    keyShift: z.number().int().min(-12).max(12).optional(),
    timeSig: z.string().max(10).optional(),
    visibility: z.enum(["private", "members", "link"]).optional(),
    allowMinors: z.boolean().optional(),
    classId: z.string().uuid().nullable().optional(),
    parts: z
      .array(
        z.object({
          code: z.string().trim().min(1).max(32),
          label: z.string().trim().min(1).max(40),
          instrument: z.enum(["violin", "viola", "cello", "piano", "bass", "voice", "custom"]),
        }),
      )
      .min(1)
      .max(12)
      .optional(),
  }),
  z.object({
    action: z.literal("join"),
    inviteCode: z.string().trim().min(4).max(12),
  }),
  z.object({
    action: z.literal("join-track"),
    inviteCode: z.string().trim().min(4).max(12),
    part: z.enum(["violin1", "violin2", "viola", "cello"]),
    recordingId: z.string().uuid().optional(),
  }),
]);

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const projects = await sql()`
    SELECT
      p.id, p.song_id, p.title, p.description, p.owner_id,
      CASE WHEN p.owner_id = ${user.id} THEN p.invite_code ELSE NULL END AS invite_code,
      p.tempo_bpm, p.key_shift, p.time_sig, p.status, p.visibility, p.allow_minors, p.class_id,
      p.created_at::text, p.updated_at::text,
      (SELECT count(*)::int FROM ensemble_parts pt WHERE pt.project_id = p.id) AS parts_count,
      (SELECT count(DISTINCT tk.part_id)::int FROM ensemble_takes tk WHERE tk.project_id = p.id AND tk.upload_complete = true) AS recorded_parts_count,
      (SELECT count(*)::int FROM ensemble_members em WHERE em.project_id = p.id AND em.status = 'active') AS members_count,
      (SELECT count(*)::int FROM ensemble_tracks t WHERE t.project_id = p.id) AS tracks_count
    FROM ensemble_projects p
    WHERE p.status <> 'archived'
      AND (
        p.owner_id = ${user.id}
        OR EXISTS (SELECT 1 FROM ensemble_members em WHERE em.project_id = p.id AND em.user_id = ${user.id} AND em.status = 'active')
        OR EXISTS (SELECT 1 FROM ensemble_tracks t WHERE t.project_id = p.id AND t.user_id = ${user.id})
      )
    ORDER BY p.updated_at DESC, p.created_at DESC LIMIT 40`;
  return json({ projects });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const db = sql();

  if (d.action === "create") {
    if (!(await checkRateLimit(user.id, "ensemble_create", 10, 60))) return json({ error: "rate_limited" }, 429);
    const [prof] = await db<{ is_minor: boolean }[]>`SELECT is_minor FROM profiles WHERE user_id = ${user.id}`;
    if (prof?.is_minor) return json({ error: "minors_cannot_create_project" }, 403);
    await recordRateLimit(user.id, "ensemble_create");

    let classId: string | null = null;
    let allowMinors = false;
    if (d.classId) {
      if (!(await isApprovedTeacher(user.id))) return json({ error: "teacher_not_approved" }, 403);
      const [cls] = await db<{ id: string }[]>`SELECT id FROM classes WHERE id = ${d.classId} AND teacher_id = ${user.id}`;
      if (!cls) return json({ error: "forbidden" }, 403);
      classId = cls.id;
      allowMinors = Boolean(d.allowMinors);
    }

    const code = makeInviteCode(6);
    const parts = d.parts ?? DEFAULT_PARTS;
    const [row] = await db.begin(async (tx) => {
      const inserted = await tx<{ id: string; invite_code: string }[]>`
        INSERT INTO ensemble_projects (
          song_id, title, description, owner_id, invite_code,
          tempo_bpm, key_shift, time_sig, visibility, allow_minors, class_id
        ) VALUES (
          ${d.songId}, ${cleanPublic(d.title, 100)}, ${cleanPublic(d.description ?? "", 400)},
          ${user.id}, ${code},
          ${d.tempoBpm ?? 96}, ${d.keyShift ?? 0}, ${d.timeSig ?? "4/4"},
          ${d.visibility ?? "members"}, ${allowMinors}, ${classId}
        )
        RETURNING id, invite_code`;
      const pid = inserted[0].id;
      await tx`
        INSERT INTO ensemble_members (project_id, user_id, role, status)
        VALUES (${pid}, ${user.id}, 'owner', 'active')
        ON CONFLICT (project_id, user_id) DO NOTHING`;
      for (let i = 0; i < parts.length; i++) {
        const pt = parts[i];
        await tx`
          INSERT INTO ensemble_parts (project_id, code, label, instrument, sort_order)
          VALUES (${pid}, ${pt.code.toLowerCase()}, ${cleanPublic(pt.label, 40)}, ${pt.instrument}, ${i + 1})
          ON CONFLICT (project_id, code) DO NOTHING`;
      }
      return inserted;
    });
    return json({ ok: true, id: row.id, inviteCode: row.invite_code });
  }

  if (d.action === "join") {
    if (!(await checkRateLimit(user.id, "ensemble_join", 20, 60))) return json({ error: "rate_limited" }, 429);
    await recordRateLimit(user.id, "ensemble_join");
    const [p] = await db<{ id: string; allow_minors: boolean; class_id: string | null; status: string }[]>`
      SELECT id, allow_minors, class_id, status FROM ensemble_projects p WHERE upper(invite_code) = ${d.inviteCode.toUpperCase()}
        AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.blocker_id = p.owner_id AND b.blocked_id = ${user.id})`;
    if (!p || p.status === "archived") return json({ error: "not_found" }, 404);
    const minorCheck = await canMinorJoinProject(user.id, p);
    if (!minorCheck.ok) return json({ error: minorCheck.reason }, 403);
    await db`
      INSERT INTO ensemble_members (project_id, user_id, role, status)
      VALUES (${p.id}, ${user.id}, 'performer', 'active')
      ON CONFLICT (project_id, user_id) DO UPDATE SET status = CASE WHEN ensemble_members.status = 'removed' THEN 'removed' ELSE 'active' END`;
    return json({ ok: true, projectId: p.id });
  }

  if (d.action === "join-track") {
    if (!(await checkRateLimit(user.id, "ensemble_join", 20, 60))) return json({ error: "rate_limited" }, 429);
    await recordRateLimit(user.id, "ensemble_join");
    const [p] = await db<{ id: string; allow_minors: boolean; class_id: string | null }[]>`
      SELECT id, allow_minors, class_id FROM ensemble_projects WHERE upper(invite_code) = ${d.inviteCode.toUpperCase()}`;
    if (!p) return json({ error: "not_found" }, 404);
    const minorCheck = await canMinorJoinProject(user.id, p);
    if (!minorCheck.ok) return json({ error: minorCheck.reason }, 403);

    if (d.recordingId) {
      const [rec] = await db<{ id: string }[]>`SELECT id FROM recordings WHERE id = ${d.recordingId} AND user_id = ${user.id}`;
      if (!rec) return json({ error: "forbidden" }, 403);
    }

    await db`
      INSERT INTO ensemble_members (project_id, user_id, role, status)
      VALUES (${p.id}, ${user.id}, 'performer', 'active')
      ON CONFLICT (project_id, user_id) DO NOTHING`;
    await db`
      INSERT INTO ensemble_tracks (project_id, user_id, part, recording_id)
      VALUES (${p.id}, ${user.id}, ${d.part}, ${d.recordingId ?? null})
      ON CONFLICT (project_id, user_id, part)
      DO UPDATE SET recording_id = COALESCE(EXCLUDED.recording_id, ensemble_tracks.recording_id)`;
    await db`
      INSERT INTO ensemble_parts (project_id, code, label, instrument, assigned_user_id)
      VALUES (${p.id}, ${d.part}, ${d.part}, ${d.part.startsWith("violin") ? "violin" : d.part}, ${user.id})
      ON CONFLICT (project_id, code) DO NOTHING`;
    return json({ ok: true, projectId: p.id });
  }

  return json({ error: "bad_request" }, 400);
}
