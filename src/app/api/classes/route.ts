import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";
import { makeInviteCode } from "@/lib/invite";
import { checkRateLimit, isApprovedTeacher, recordRateLimit, requireApprovedTeacher } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

function makeCode() {
  return makeInviteCode(6);
}

const createSchema = z.object({
  action: z.enum(["create", "join", "assign", "rotate"]),
  name: z.string().trim().min(2).max(80).optional(),
  inviteCode: z.string().trim().min(4).max(12).optional(),
  classId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(100).optional(),
  songId: z.string().max(60).optional(),
  targetBpm: z.number().int().min(40).max(200).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const db = sql();
  const classes = await db<{ id: string; name: string; invite_code: string | null; teacher_id: string; role: string; members_count: number; assignments_count: number }[]>`
    SELECT
      c.id, c.name,
      CASE WHEN cm.role = 'teacher' AND c.teacher_id = ${user.id} THEN c.invite_code ELSE NULL END AS invite_code,
      c.teacher_id, cm.role,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id) AS members_count,
      (SELECT count(*)::int FROM assignments a WHERE a.class_id = c.id) AS assignments_count
    FROM class_members cm
    JOIN classes c ON c.id = cm.class_id
    WHERE cm.user_id = ${user.id} AND cm.status = 'active'
    ORDER BY c.created_at DESC`;

  const assignments = await db`
    SELECT a.id, a.class_id, a.title, a.song_id, a.target_bpm, to_char(a.due_date, 'YYYY-MM-DD') AS due_date
    FROM assignments a
    JOIN class_members cm ON cm.class_id = a.class_id AND cm.user_id = ${user.id} AND cm.status = 'active'
    WHERE a.target_user_ids IS NULL OR ${user.id} = ANY(a.target_user_ids)
    ORDER BY a.created_at DESC LIMIT 30`;

  return json({ classes, assignments });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = createSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  const db = sql();

  if (d.action === "create") {
    return json({ error: "use_teach_api" }, 403);
  }

  if (d.action === "join") {
    if (!d.inviteCode) return json({ error: "bad_request" }, 400);
    const ok = await checkRateLimit(user.id, "join_class", 10, 60);
    if (!ok) return json({ error: "rate_limited" }, 429);
    await recordRateLimit(user.id, "join_class");
    const [cls] = await db<{ id: string; teacher_id: string; join_mode: string; max_students: number; active_count: number }[]>`
      SELECT
        c.id, c.teacher_id, c.join_mode, c.max_students,
        (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS active_count
      FROM classes c WHERE upper(c.invite_code) = ${d.inviteCode.toUpperCase()} AND c.archived_at IS NULL`;
    if (!cls) return json({ error: "not_found" }, 404);
    if (!(await isApprovedTeacher(cls.teacher_id))) return json({ error: "class_unavailable" }, 403);
    const [existing] = await db<{ status: string }[]>`
      SELECT status FROM class_members WHERE class_id = ${cls.id} AND user_id = ${user.id}`;
    if (existing?.status === "removed") return json({ error: "removed_from_class" }, 403);
    if (cls.join_mode === "closed") return json({ error: "class_closed" }, 403);
    // Học viên dưới 16 tuổi cần có đồng ý của phụ huynh
    const [studentProf] = await db<{ is_minor: boolean; guardian_status: string }[]>`
      SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${user.id}`;
    if (studentProf?.is_minor && studentProf.guardian_status !== "granted") {
      return json({ error: "guardian_consent_required" }, 403);
    }
    if (cls.active_count >= cls.max_students) return json({ error: "class_full" }, 409);
    const status = cls.join_mode === "approval" ? "pending" : "active";
    await db`
      INSERT INTO class_members (class_id, user_id, role, member_role, status)
      VALUES (${cls.id}, ${user.id}, 'student', 'student', ${status})
      ON CONFLICT (class_id, user_id) DO UPDATE SET status = CASE WHEN class_members.role = 'teacher' THEN class_members.status ELSE ${status} END`;
    return json({ ok: true, id: cls.id, status });
  }

  if (d.action === "rotate") {
    const okTeacher = await requireApprovedTeacher(user.id);
    if (okTeacher instanceof Response) return okTeacher;
    if (!d.classId) return json({ error: "bad_request" }, 400);
    const [cls] = await db<{ id: string }[]>`SELECT id FROM classes WHERE id = ${d.classId} AND teacher_id = ${user.id} AND archived_at IS NULL`;
    if (!cls) return json({ error: "forbidden" }, 403);
    const code = makeCode();
    await db`UPDATE classes SET invite_code = ${code} WHERE id = ${cls.id}`;
    return json({ ok: true, inviteCode: code });
  }

  if (d.action === "assign") {
    const okTeacher = await requireApprovedTeacher(user.id);
    if (okTeacher instanceof Response) return okTeacher;
    if (!d.classId || !d.title) return json({ error: "bad_request" }, 400);
    const [cls] = await db<{ id: string }[]>`SELECT id FROM classes WHERE id = ${d.classId} AND teacher_id = ${user.id} AND archived_at IS NULL`;
    if (!cls) return json({ error: "forbidden" }, 403);
    const [row] = await db<{ id: string }[]>`
      INSERT INTO assignments (class_id, title, song_id, target_bpm, due_date)
      VALUES (${cls.id}, ${d.title}, ${d.songId ?? null}, ${d.targetBpm ?? null}, ${d.dueDate ?? null})
      RETURNING id`;
    const students = await db<{ user_id: string }[]>`SELECT user_id FROM class_members WHERE class_id = ${cls.id} AND role = 'student'`;
    void sendPushToUsers(
      students.map((s) => s.user_id),
      { title: "Bài tập mới trong lớp", body: d.title, url: `/classes/${cls.id}` },
      { title: "New class assignment", body: d.title, url: `/classes/${cls.id}` },
    );
    return json({ ok: true, id: row.id });
  }

  return json({ error: "bad_request" }, 400);
}
