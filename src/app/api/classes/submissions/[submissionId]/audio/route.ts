import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { isApprovedTeacher } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

/** Phát audio bài nộp: chỉ học viên sở hữu bài nộp hoặc giáo viên đang hoạt động của lớp mới được truy cập. */
export async function GET(req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { submissionId } = await params;
  if (!z.string().uuid().safeParse(submissionId).success) return json({ error: "bad_request" }, 400);

  const [row] = await sql()<{ data: Buffer; mime: string; student_id: string }[]>`
    SELECT r.data, r.mime, s.user_id AS student_id
    FROM submissions s
    JOIN assignments a ON a.id = s.assignment_id
    JOIN classes c ON c.id = a.class_id
    JOIN recordings r ON r.id = s.recording_id
    WHERE s.id = ${submissionId}
      AND (
        s.user_id = ${user.id}
        OR c.teacher_id = ${user.id}
        OR EXISTS (
          SELECT 1 FROM class_members cm
          WHERE cm.class_id = c.id AND cm.user_id = ${user.id}
            AND cm.status = 'active'
            AND (cm.role = 'teacher' OR cm.member_role = 'co_teacher')
        )
      )`;
  if (!row) return json({ error: "forbidden" }, 403);
  if (row.student_id !== user.id && !(await isApprovedTeacher(user.id))) {
    return json({ error: "teacher_not_approved" }, 403);
  }

  return new Response(new Uint8Array(row.data), {
    status: 200,
    headers: {
      "Content-Type": row.mime || "audio/webm",
      "Cache-Control": "private, no-store",
    },
  });
}
