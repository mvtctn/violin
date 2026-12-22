import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { getLimits } from "@/lib/flags";
import { checkRateLimit, isApprovedTeacher, logClassAudit, recordRateLimit, requireApprovedTeacher } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

// Bộ nhớ tạm giới hạn 30 lần/giờ theo IP cho endpoint xem trước mã mời (chống dò mã)
const ipHits = new Map<string, { count: number; resetAt: number }>();
function checkIpLimit(req: Request, max = 30, windowMs = 3600_000): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const cur = ipHits.get(ip);
  if (!cur || now > cur.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (cur.count >= max) return false;
  cur.count++;
  return true;
}

export async function GET(req: Request) {
  if (!checkIpLimit(req, 30, 3600_000)) return json({ error: "rate_limited" }, 429);
  const code = (new URL(req.url).searchParams.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [cls] = await db<{
    id: string;
    teacher_id: string;
    name: string;
    description: string | null;
    level_id: string | null;
    cover_color: string;
    join_mode: string;
    max_students: number;
    archived_at: string | null;
    teacher_name: string;
    teacher_verified: boolean;
    active_count: number;
  }[]>`
    SELECT
      c.id, c.teacher_id, c.name, c.description, c.level_id, c.cover_color, c.join_mode, c.max_students, c.archived_at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Teacher') AS teacher_name,
      (p.teacher_status = 'approved' OR COALESCE(tp.verified, false)) AS teacher_verified,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS active_count
    FROM classes c
    JOIN profiles p ON p.user_id = c.teacher_id
    LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_id
    WHERE upper(c.invite_code) = ${code} AND c.archived_at IS NULL`;

  if (!cls) return json({ error: "not_found" }, 404);
  if (!(await isApprovedTeacher(cls.teacher_id))) return json({ error: "class_unavailable" }, 403);
  return json({ classPreview: { ...cls, teacher_id: undefined, teacher_verified: true } });
}

const joinSchema = z.object({
  code: z.string().trim().min(4).max(12),
  asCoTeacher: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;

  const allowed = await checkRateLimit(user.id, "join_class", (await getLimits()).joinRatePerHour, 60);
  if (!allowed) return json({ error: "rate_limited" }, 429);
  await recordRateLimit(user.id, "join_class");

  const parsed = joinSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const code = parsed.data.code.toUpperCase();
  const db = sql();

  if (parsed.data.asCoTeacher) {
    const okTeacher = await requireApprovedTeacher(user.id);
    if (okTeacher instanceof Response) return okTeacher;
    const [cls] = await db<{ id: string; teacher_id: string }[]>`
      SELECT id, teacher_id FROM classes WHERE upper(co_teacher_code) = ${code} AND archived_at IS NULL`;
    if (!cls) return json({ error: "not_found" }, 404);
    if (!(await isApprovedTeacher(cls.teacher_id))) return json({ error: "class_unavailable" }, 403);
    const [existing] = await db<{ status: string }[]>`
      SELECT status FROM class_members WHERE class_id = ${cls.id} AND user_id = ${user.id}`;
    if (existing?.status === "removed") return json({ error: "removed_from_class" }, 403);
    await db`
      INSERT INTO class_members (class_id, user_id, role, member_role, status)
      VALUES (${cls.id}, ${user.id}, 'teacher', 'co_teacher', 'active')
      ON CONFLICT (class_id, user_id) DO UPDATE SET role = 'teacher', member_role = 'co_teacher', status = 'active'`;
    await logClassAudit(cls.id, user.id, "co_teacher_joined", user.id);
    return json({ ok: true, id: cls.id, role: "co_teacher" });
  }

  const [cls] = await db<{
    id: string;
    teacher_id: string;
    join_mode: string;
    max_students: number;
    active_count: number;
  }[]>`
    SELECT
      c.id, c.teacher_id, c.join_mode, c.max_students,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS active_count
    FROM classes c
    WHERE upper(c.invite_code) = ${code} AND c.archived_at IS NULL`;

  if (!cls) return json({ error: "not_found" }, 404);
  if (!(await isApprovedTeacher(cls.teacher_id))) return json({ error: "class_unavailable" }, 403);

  const [existing] = await db<{ status: string }[]>`
    SELECT status FROM class_members WHERE class_id = ${cls.id} AND user_id = ${user.id}`;
  if (existing?.status === "removed") {
    return json({ error: "removed_from_class" }, 403);
  }
  if (cls.join_mode === "closed") return json({ error: "class_closed" }, 403);

  const [studentProf] = await db<{ is_minor: boolean; guardian_status: string }[]>`
    SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${user.id}`;
  if (studentProf?.is_minor && studentProf.guardian_status !== "granted") {
    return json({ error: "guardian_consent_required" }, 403);
  }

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
