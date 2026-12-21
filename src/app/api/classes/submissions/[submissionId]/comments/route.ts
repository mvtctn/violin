import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";
import { isApprovedTeacher } from "@/lib/class-auth";
import { sendMail } from "@/lib/mailer";
import { buildCommentEmail } from "@/lib/email-templates";

export const dynamic = "force-dynamic";

const postSchema = z.object({
  body: z.string().trim().min(1).max(500),
  atSec: z.number().int().min(0).max(3600).nullable().optional(),
});

async function checkAccess(submissionId: string, userId: string) {
  const [sub] = await sql()<{ id: string; student_id: string; teacher_id: string; class_id: string; title: string }[]>`
    SELECT s.id, s.user_id AS student_id, c.teacher_id, c.id AS class_id, a.title
    FROM submissions s
    JOIN assignments a ON a.id = s.assignment_id
    JOIN classes c ON c.id = a.class_id
    WHERE s.id = ${submissionId}`;
  if (!sub) return null;
  if (sub.student_id !== userId) {
    if (sub.teacher_id !== userId) return "forbidden" as const;
    if (!(await isApprovedTeacher(userId))) return "forbidden" as const;
  }
  return sub;
}

export async function GET(req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { submissionId } = await params;
  if (!z.string().uuid().safeParse(submissionId).success) return json({ error: "bad_request" }, 400);

  const access = await checkAccess(submissionId, user.id);
  if (access === null) return json({ error: "not_found" }, 404);
  if (access === "forbidden") return json({ error: "forbidden" }, 403);

  const comments = await sql()`
    SELECT c.id, c.author_id, c.at_sec, c.body, c.created_at::text,
      CASE WHEN c.author_id = ${access.teacher_id} THEN 'teacher' ELSE 'student' END AS role
    FROM comments c
    WHERE c.submission_id = ${submissionId}
    ORDER BY COALESCE(c.at_sec, 999999) ASC, c.created_at ASC`;

  return json({ items: comments });
}

export async function POST(req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { submissionId } = await params;
  if (!z.string().uuid().safeParse(submissionId).success) return json({ error: "bad_request" }, 400);

  const access = await checkAccess(submissionId, user.id);
  if (access === null) return json({ error: "not_found" }, 404);
  if (access === "forbidden") return json({ error: "forbidden" }, 403);

  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const [row] = await sql()<{ id: string }[]>`
    INSERT INTO comments (submission_id, author_id, at_sec, body)
    VALUES (${submissionId}, ${user.id}, ${parsed.data.atSec ?? null}, ${parsed.data.body})
    RETURNING id`;

  const recipient = user.id === access.teacher_id ? access.student_id : access.teacher_id;
  void sendPushToUsers(
    [recipient],
    { title: "Nhận xét mới trên bài nộp", body: `${access.title}: ${parsed.data.body.slice(0, 80)}`, url: `/classes/${access.class_id}` },
    { title: "New comment on submission", body: `${access.title}: ${parsed.data.body.slice(0, 80)}`, url: `/classes/${access.class_id}` },
  );

  void (async () => {
    const db = sql();
    const [recProf] = await db<{ email: string | null; display_name: string | null; locale: string | null }[]>`
      SELECT email, display_name, locale FROM profiles WHERE user_id = ${recipient} LIMIT 1`;
    if (!recProf?.email) return;
    const [authProf] = await db<{ display_name: string | null }[]>`
      SELECT display_name FROM profiles WHERE user_id = ${user.id} LIMIT 1`;
    const en = recProf.locale === "en";
    const authorName = authProf?.display_name?.trim() || user.name || (user.id === access.teacher_id ? (en ? "Teacher" : "Giáo viên") : (en ? "Student" : "Học viên"));
    await sendMail(
      buildCommentEmail({
        to: recProf.email,
        recipientName: recProf.display_name,
        authorName,
        assignmentTitle: access.title,
        body: parsed.data.body,
        classId: access.class_id,
        isRecipientTeacher: recipient === access.teacher_id,
        en,
      }),
      { template: "submission_comment" },
    );
  })().catch(() => undefined);

  return json({ ok: true, id: row.id });
}
