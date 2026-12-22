import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { vnToday } from "@/lib/progress";
import { requireApprovedTeacher } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const okTeacher = await requireApprovedTeacher(user.id);
  if (okTeacher instanceof Response) return okTeacher;
  const db = sql();

  const [prof] = await db<{ teacher_status: string; teacher_grace_until: string | null }[]>`
    SELECT teacher_status, teacher_grace_until::text FROM profiles WHERE user_id = ${user.id}`;

  const classes = await db<{
    id: string;
    name: string;
    description: string | null;
    level_id: string | null;
    cover_color: string;
    join_mode: string;
    max_students: number;
    archived_at: string | null;
    invite_code: string | null;
    is_owner: boolean;
    students_count: number;
    pending_joins: number;
    pending_grades: number;
    avg_xp: number;
  }[]>`
    SELECT
      c.id, c.name, c.description, c.level_id, c.cover_color, c.join_mode, c.max_students,
      c.archived_at::text, c.invite_code,
      (c.teacher_id = ${user.id}) AS is_owner,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS students_count,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'pending') AS pending_joins,
      (SELECT count(*)::int FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.class_id = c.id AND s.grade IS NULL) AS pending_grades,
      COALESCE((SELECT round(avg(p.xp))::int FROM class_members m JOIN profiles p ON p.user_id = m.user_id WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active'), 0) AS avg_xp
    FROM classes c
    WHERE c.teacher_id = ${user.id}
       OR EXISTS (
         SELECT 1 FROM class_members cm
         WHERE cm.class_id = c.id AND cm.user_id = ${user.id}
           AND cm.status = 'active'
           AND (cm.role = 'teacher' OR cm.member_role = 'co_teacher')
       )
    ORDER BY (c.archived_at IS NOT NULL) ASC, c.created_at DESC`;

  const [upcomingDue] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt
    FROM assignments a
    JOIN classes c ON c.id = a.class_id
    WHERE (c.teacher_id = ${user.id} OR EXISTS (SELECT 1 FROM class_members cm WHERE cm.class_id = c.id AND cm.user_id = ${user.id} AND cm.status = 'active' AND (cm.role = 'teacher' OR cm.member_role = 'co_teacher')))
      AND c.archived_at IS NULL
      AND a.due_date >= ${vnToday()}::date
      AND a.due_date <= ${vnToday()}::date + interval '7 days'`;

  const [inactive] = await db<{ cnt: number }[]>`
    SELECT count(DISTINCT m.user_id)::int AS cnt
    FROM class_members m
    JOIN classes c ON c.id = m.class_id
    JOIN profiles p ON p.user_id = m.user_id
    WHERE (c.teacher_id = ${user.id} OR EXISTS (SELECT 1 FROM class_members cm WHERE cm.class_id = c.id AND cm.user_id = ${user.id} AND cm.status = 'active' AND (cm.role = 'teacher' OR cm.member_role = 'co_teacher')))
      AND c.archived_at IS NULL
      AND m.role = 'student' AND m.status = 'active'
      AND (p.last_practice_date IS NULL OR p.last_practice_date < ${vnToday()}::date - interval '7 days')`;

  const activeClasses = classes.filter((c) => !c.archived_at);
  return json({
    summary: {
      activeClasses: activeClasses.length,
      totalStudents: activeClasses.reduce((acc, c) => acc + c.students_count, 0),
      pendingGrades: activeClasses.reduce((acc, c) => acc + c.pending_grades, 0),
      pendingJoins: activeClasses.reduce((acc, c) => acc + c.pending_joins, 0),
      upcomingDue: upcomingDue?.cnt ?? 0,
      inactive7d: inactive?.cnt ?? 0,
    },
    teacherStatus: prof?.teacher_status ?? "none",
    teacherGraceUntil: prof?.teacher_grace_until ?? null,
    classes,
  });
}
