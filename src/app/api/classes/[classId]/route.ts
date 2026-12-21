import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { requireApprovedTeacher } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [member] = await db<{ role: string; status: string }[]>`
    SELECT role, status FROM class_members WHERE class_id = ${classId} AND user_id = ${user.id} AND status = 'active'`;
  if (!member) return json({ error: "forbidden" }, 403);

  const [cls] = await db<{ id: string; name: string; invite_code: string; teacher_id: string }[]>`
    SELECT id, name, invite_code, teacher_id FROM classes WHERE id = ${classId}`;
  if (!cls) return json({ error: "not_found" }, 404);

  const isTeacher = member.role === "teacher" && cls.teacher_id === user.id;

  const members = await db<{ user_id: string; role: string; name: string }[]>`
    SELECT
      cm.user_id,
      cm.role,
      CASE WHEN p.show_on_leaderboard OR cm.user_id = ${user.id} OR ${isTeacher}
           THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(cm.user_id, 1, 4))
           ELSE 'Violinist #' || substr(cm.user_id, 1, 4) END AS name
    FROM class_members cm
    JOIN profiles p ON p.user_id = cm.user_id
    WHERE cm.class_id = ${classId} AND cm.status = 'active'
    ORDER BY cm.role DESC, cm.joined_at ASC`;

  const assignments = await db<{ id: string; title: string; song_id: string | null; target_bpm: number | null; due_date: string | null }[]>`
    SELECT id, title, song_id, target_bpm, to_char(due_date, 'YYYY-MM-DD') AS due_date
    FROM assignments
    WHERE class_id = ${classId}
      AND (${isTeacher} OR target_user_ids IS NULL OR ${user.id} = ANY(target_user_ids))
    ORDER BY created_at DESC`;

  const submissions = isTeacher
    ? await db<{ id: string; assignment_id: string; user_id: string; recording_id: string | null; grade: number | null; created_at: string; comments_count: number }[]>`
        SELECT s.id, s.assignment_id, s.user_id, s.recording_id, s.grade, s.created_at::text,
          (SELECT count(*)::int FROM comments c WHERE c.submission_id = s.id) AS comments_count
        FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        WHERE a.class_id = ${classId}`
    : await db<{ id: string; assignment_id: string; user_id: string; recording_id: string | null; grade: number | null; created_at: string; comments_count: number }[]>`
        SELECT s.id, s.assignment_id, s.user_id, s.recording_id, s.grade, s.created_at::text,
          (SELECT count(*)::int FROM comments c WHERE c.submission_id = s.id) AS comments_count
        FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        WHERE a.class_id = ${classId} AND s.user_id = ${user.id}`;

  return json({
    classInfo: {
      id: cls.id,
      name: cls.name,
      invite_code: isTeacher ? cls.invite_code : null,
      isTeacher,
    },
    members: isTeacher ? members : members.filter((m) => m.user_id === user.id || m.role === "teacher"),
    assignments,
    submissions,
  });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ classId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const okTeacher = await requireApprovedTeacher(user.id);
  if (okTeacher instanceof Response) return okTeacher;
  const { classId } = await params;
  if (!z.string().uuid().safeParse(classId).success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [cls] = await db<{ id: string }[]>`SELECT id FROM classes WHERE id = ${classId} AND teacher_id = ${user.id}`;
  if (!cls) return json({ error: "forbidden" }, 403);

  const url = new URL(req.url);
  const memberId = url.searchParams.get("memberId");
  const assignmentId = url.searchParams.get("assignmentId");

  if (memberId) {
    if (memberId === user.id) return json({ error: "cannot_remove_teacher" }, 400);
    await db`DELETE FROM class_members WHERE class_id = ${classId} AND user_id = ${memberId}`;
    return json({ ok: true });
  }

  if (assignmentId) {
    if (!z.string().uuid().safeParse(assignmentId).success) return json({ error: "bad_request" }, 400);
    const [a] = await db<{ id: string }[]>`SELECT id FROM assignments WHERE id = ${assignmentId} AND class_id = ${classId}`;
    if (!a) return json({ error: "not_found" }, 404);
    await db.begin(async (tx) => {
      await tx`DELETE FROM comments WHERE submission_id IN (SELECT id FROM submissions WHERE assignment_id = ${assignmentId})`;
      await tx`DELETE FROM submissions WHERE assignment_id = ${assignmentId}`;
      await tx`DELETE FROM assignments WHERE id = ${assignmentId} AND class_id = ${classId}`;
    });
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
