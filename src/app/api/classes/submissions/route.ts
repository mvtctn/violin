import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";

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

  // Kiểm tra học viên thuộc lớp của bài giao
  const [assign] = await db<{ id: string; class_id: string }[]>`
    SELECT a.id, a.class_id
    FROM assignments a
    JOIN class_members cm ON cm.class_id = a.class_id AND cm.user_id = ${user.id}
    WHERE a.id = ${assignmentId}`;
  if (!assign) return json({ error: "forbidden" }, 403);

  // Kiểm tra bản ghi âm thuộc về người nộp
  const [rec] = await db<{ id: string }[]>`SELECT id FROM recordings WHERE id = ${recordingId} AND user_id = ${user.id}`;
  if (!rec) return json({ error: "forbidden" }, 403);

  const [sub] = await db<{ id: string }[]>`
    INSERT INTO submissions (assignment_id, user_id, recording_id)
    VALUES (${assignmentId}, ${user.id}, ${recordingId})
    ON CONFLICT (assignment_id, user_id)
    DO UPDATE SET recording_id = EXCLUDED.recording_id, grade = NULL, created_at = now()
    RETURNING id`;

  return json({ ok: true, id: sub.id });
}

export async function PATCH(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = gradeSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { submissionId, grade } = parsed.data;
  const db = sql();

  const [sub] = await db<{ id: string }[]>`
    SELECT s.id
    FROM submissions s
    JOIN assignments a ON a.id = s.assignment_id
    JOIN classes c ON c.id = a.class_id
    WHERE s.id = ${submissionId} AND c.teacher_id = ${user.id}`;
  if (!sub) return json({ error: "forbidden" }, 403);

  await db`UPDATE submissions SET grade = ${grade} WHERE id = ${submissionId}`;
  return json({ ok: true });
}
