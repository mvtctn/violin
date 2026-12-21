import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { isApprovedTeacher, requireApprovedTeacher } from "@/lib/class-auth";
import { sendMail } from "@/lib/mailer";
import { buildSubmissionEmail } from "@/lib/email-templates";

export const dynamic = "force-dynamic";

const submitSchema = z.object({
  assignmentId: z.string().uuid(),
  recordingId: z.string().uuid(),
});

const gradeSchema = z.object({
  submissionId: z.string().uuid(),
  grade: z.number().int().min(0).max(100),
});

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = submitSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { assignmentId, recordingId } = parsed.data;
  const db = sql();

  // Kiểm tra học viên dưới 16 tuổi cần có đồng ý của phụ huynh
  const [prof] = await db<{ is_minor: boolean; guardian_status: string }[]>`
    SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${user.id}`;
  if (prof?.is_minor && prof.guardian_status !== "granted") {
    return json({ error: "guardian_consent_required" }, 403);
  }

  // Kiểm tra học viên đang active trong lớp, lớp chưa lưu trữ, đúng đối tượng được giao
  const [assign] = await db<{ id: string; class_id: string; teacher_id: string; max_attempts: number; title: string }[]>`
    SELECT a.id, a.class_id, c.teacher_id, a.max_attempts, a.title
    FROM assignments a
    JOIN classes c ON c.id = a.class_id
    JOIN class_members cm ON cm.class_id = a.class_id AND cm.user_id = ${user.id} AND cm.status = 'active'
    WHERE a.id = ${assignmentId}
      AND c.archived_at IS NULL
      AND (a.target_user_ids IS NULL OR ${user.id} = ANY(a.target_user_ids))`;
  if (!assign) return json({ error: "forbidden" }, 403);
  if (!(await isApprovedTeacher(assign.teacher_id))) return json({ error: "class_readonly" }, 403);

  // Kiểm tra bản ghi âm thuộc về người nộp
  const [rec] = await db<{ id: string }[]>`SELECT id FROM recordings WHERE id = ${recordingId} AND user_id = ${user.id}`;
  if (!rec) return json({ error: "forbidden" }, 403);

  // Kiểm tra giới hạn số lần nộp
  const [prevSub] = await db<{ attempt_count: number }[]>`
    SELECT attempt_count FROM submissions WHERE assignment_id = ${assignmentId} AND user_id = ${user.id}`;
  if (prevSub && prevSub.attempt_count >= assign.max_attempts) {
    return json({ error: "max_attempts_reached" }, 409);
  }

  const [sub] = await db<{ id: string; attempt_count: number }[]>`
    INSERT INTO submissions (assignment_id, user_id, recording_id, attempt_count)
    VALUES (${assignmentId}, ${user.id}, ${recordingId}, 1)
    ON CONFLICT (assignment_id, user_id)
    DO UPDATE SET
      recording_id = EXCLUDED.recording_id,
      grade = NULL,
      rubric_pitch = NULL,
      rubric_rhythm = NULL,
      rubric_tone = NULL,
      rubric_posture = NULL,
      feedback_note = NULL,
      graded_at = NULL,
      attempt_count = submissions.attempt_count + 1,
      created_at = now()
    RETURNING id, attempt_count`;

  void (async () => {
    const [teacher] = await db<{ email: string | null; display_name: string | null; locale: string | null }[]>`
      SELECT email, display_name, locale FROM profiles WHERE user_id = ${assign.teacher_id} LIMIT 1`;
    if (!teacher?.email) return;
    const [student] = await db<{ display_name: string | null }[]>`
      SELECT display_name FROM profiles WHERE user_id = ${user.id} LIMIT 1`;
    const studentName = student?.display_name?.trim() || user.name || (teacher.locale === "en" ? "Student" : "Học viên");
    await sendMail(
      buildSubmissionEmail({
        to: teacher.email,
        teacherName: teacher.display_name,
        studentName,
        assignmentTitle: assign.title,
        classId: assign.class_id,
        attemptCount: sub.attempt_count,
        en: teacher.locale === "en",
      }),
      { template: "submission_new" },
    );
  })().catch(() => undefined);

  return json({ ok: true, id: sub.id, attemptCount: sub.attempt_count });
}

export async function PATCH(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const okTeacher = await requireApprovedTeacher(user.id);
  if (okTeacher instanceof Response) return okTeacher;
  const parsed = gradeSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { submissionId, grade } = parsed.data;
  const db = sql();

  const [sub] = await db<{ id: string }[]>`
    SELECT s.id
    FROM submissions s
    JOIN assignments a ON a.id = s.assignment_id
    JOIN classes c ON c.id = a.class_id
    WHERE s.id = ${submissionId} AND c.teacher_id = ${user.id} AND c.archived_at IS NULL`;
  if (!sub) return json({ error: "forbidden" }, 403);

  await db`UPDATE submissions SET grade = ${grade} WHERE id = ${submissionId}`;
  return json({ ok: true });
}
