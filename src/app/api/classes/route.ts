import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";
import { makeInviteCode } from "@/lib/invite";
import { checkRateLimit, recordRateLimit } from "@/lib/class-auth";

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
    WHERE cm.user_id = ${user.id}
    ORDER BY c.created_at DESC`;

  const assignments = await db`
    SELECT a.id, a.class_id, a.title, a.song_id, a.target_bpm, to_char(a.due_date, 'YYYY-MM-DD') AS due_date
    FROM assignments a
    JOIN class_members cm ON cm.class_id = a.class_id AND cm.user_id = ${user.id}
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
    if (!d.name) return json({ error: "bad_request" }, 400);
    const code = makeCode();
    const [cls] = await db<{ id: string; invite_code: string }[]>`
      INSERT INTO classes (name, invite_code, teacher_id) VALUES (${d.name}, ${code}, ${user.id}) RETURNING id, invite_code`;
    await db`INSERT INTO class_members (class_id, user_id, role) VALUES (${cls.id}, ${user.id}, 'teacher') ON CONFLICT DO NOTHING`;
    return json({ ok: true, id: cls.id, inviteCode: cls.invite_code });
  }

  if (d.action === "join") {
    if (!d.inviteCode) return json({ error: "bad_request" }, 400);
    const ok = await checkRateLimit(user.id, "join_class", 10, 60);
    if (!ok) return json({ error: "rate_limited" }, 429);
    await recordRateLimit(user.id, "join_class");
    const [cls] = await db<{ id: string; join_mode: string; max_students: number; active_count: number }[]>`
      SELECT
        c.id, c.join_mode, c.max_students,
        (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS active_count
      FROM classes c WHERE upper(c.invite_code) = ${d.inviteCode.toUpperCase()} AND c.archived_at IS NULL`;
    if (!cls) return json({ error: "not_found" }, 404);
    if (cls.join_mode === "closed") return json({ error: "class_closed" }, 403);
    if (cls.active_count >= cls.max_students) return json({ error: "class_full" }, 409);
    const status = cls.join_mode === "approval" ? "pending" : "active";
    await db`
      INSERT INTO class_members (class_id, user_id, role, member_role, status)
      VALUES (${cls.id}, ${user.id}, 'student', 'student', ${status})
      ON CONFLICT (class_id, user_id) DO UPDATE SET status = CASE WHEN class_members.role = 'teacher' THEN class_members.status ELSE ${status} END`;
    return json({ ok: true, id: cls.id, status });
  }

  if (d.action === "rotate") {
    if (!d.classId) return json({ error: "bad_request" }, 400);
    const [cls] = await db<{ id: string }[]>`SELECT id FROM classes WHERE id = ${d.classId} AND teacher_id = ${user.id}`;
    if (!cls) return json({ error: "forbidden" }, 403);
    const code = makeCode();
    await db`UPDATE classes SET invite_code = ${code} WHERE id = ${cls.id}`;
    return json({ ok: true, inviteCode: code });
  }

  if (d.action === "assign") {
    if (!d.classId || !d.title) return json({ error: "bad_request" }, 400);
    const [cls] = await db<{ id: string }[]>`SELECT id FROM classes WHERE id = ${d.classId} AND teacher_id = ${user.id}`;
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
