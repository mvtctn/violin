import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { checkRateLimit, logClassAudit, recordRateLimit } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const code = (new URL(req.url).searchParams.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [cls] = await db<{
    id: string;
    name: string;
    description: string | null;
    level_id: string | null;
    cover_color: string;
    join_mode: string;
    max_students: number;
    archived_at: string | null;
    teacher_name: string;
    active_count: number;
  }[]>`
    SELECT
      c.id, c.name, c.description, c.level_id, c.cover_color, c.join_mode, c.max_students, c.archived_at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Teacher') AS teacher_name,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS active_count
    FROM classes c
    JOIN profiles p ON p.user_id = c.teacher_id
    WHERE upper(c.invite_code) = ${code} AND c.archived_at IS NULL`;

  if (!cls) return json({ error: "not_found" }, 404);
  return json({ classPreview: cls });
}

const joinSchema = z.object({
  code: z.string().trim().min(4).max(12),
  asCoTeacher: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;

  const allowed = await checkRateLimit(user.id, "join_class", 10, 60);
  if (!allowed) return json({ error: "rate_limited" }, 429);
  await recordRateLimit(user.id, "join_class");

  const parsed = joinSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const code = parsed.data.code.toUpperCase();
  const db = sql();

  if (parsed.data.asCoTeacher) {
    const [cls] = await db<{ id: string; teacher_id: string }[]>`
      SELECT id, teacher_id FROM classes WHERE upper(co_teacher_code) = ${code} AND archived_at IS NULL`;
    if (!cls) return json({ error: "not_found" }, 404);
    await db`UPDATE profiles SET role = 'teacher' WHERE user_id = ${user.id}`;
    await db`
      INSERT INTO class_members (class_id, user_id, role, member_role, status)
      VALUES (${cls.id}, ${user.id}, 'teacher', 'co_teacher', 'active')
      ON CONFLICT (class_id, user_id) DO UPDATE SET role = 'teacher', member_role = 'co_teacher', status = 'active'`;
    await logClassAudit(cls.id, user.id, "co_teacher_joined", user.id);
    return json({ ok: true, id: cls.id, role: "co_teacher" });
  }

  const [cls] = await db<{
    id: string;
    join_mode: string;
    max_students: number;
    archived_at: string | null;
    active_count: number;
  }[]>`
    SELECT
      c.id, c.join_mode, c.max_students, c.archived_at::text,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS active_count
    FROM classes c
    WHERE upper(c.invite_code) = ${code} AND c.archived_at IS NULL`;

  if (!cls) return json({ error: "not_found" }, 404);
  if (cls.join_mode === "closed") return json({ error: "class_closed" }, 403);
  if (cls.active_count >= cls.max_students) return json({ error: "class_full" }, 409);

  const nextStatus = cls.join_mode === "approval" ? "pending" : "active";
  await db`
    INSERT INTO class_members (class_id, user_id, role, member_role, status)
    VALUES (${cls.id}, ${user.id}, 'student', 'student', ${nextStatus})
    ON CONFLICT (class_id, user_id) DO UPDATE SET
      status = CASE WHEN class_members.role = 'teacher' THEN class_members.status ELSE ${nextStatus} END`;

  await logClassAudit(cls.id, user.id, nextStatus === "pending" ? "join_requested" : "student_joined", user.id);
  return json({ ok: true, id: cls.id, status: nextStatus });
}
