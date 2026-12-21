import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const delSchema = z.object({
  confirm: z.string().trim(),
});

/** Xoá tài khoản cá nhân trong một transaction. Yêu cầu gõ "XOÁ" hoặc "DELETE". */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = delSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const c = parsed.data.confirm.toUpperCase();
  if (c !== "XOÁ" && c !== "XOA" && c !== "DELETE") {
    return json({ error: "confirm_mismatch" }, 400);
  }

  const db = sql();
  const [activeClasses] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt
    FROM classes c
    JOIN class_members cm ON cm.class_id = c.id AND cm.role = 'student' AND cm.status = 'active'
    WHERE c.teacher_id = ${user.id} AND c.archived_at IS NULL`;
  if ((activeClasses?.cnt ?? 0) > 0) {
    return json({ error: "teacher_has_active_students" }, 409);
  }

  await db.begin(async (tx) => {
    // Tạo hồ sơ ẩn danh dùng chung để bảo toàn khóa ngoại & ẩn danh hóa bài nộp
    await tx`
      INSERT INTO profiles (user_id, display_name, role, onboarded, show_on_leaderboard, public_profile)
      VALUES ('__deleted_user__', 'Học viên đã rời', 'student', true, false, false)
      ON CONFLICT (user_id) DO NOTHING`;
    // Ẩn danh hóa bài nộp trong lớp của người khác để không mất ngữ cảnh điểm số
    await tx`
      UPDATE submissions
      SET user_id = '__deleted_user__', anonymous_label = 'Học viên đã rời', recording_id = NULL
      WHERE user_id = ${user.id}
        AND NOT EXISTS (
          SELECT 1 FROM submissions s2
          WHERE s2.assignment_id = submissions.assignment_id AND s2.user_id = '__deleted_user__'
        )`;
    await tx`DELETE FROM comments WHERE submission_id IN (SELECT id FROM submissions WHERE user_id = ${user.id})`;
    await tx`DELETE FROM submissions WHERE user_id = ${user.id}`;
    await tx`DELETE FROM class_attendance WHERE user_id = ${user.id}`;
    await tx`DELETE FROM class_members WHERE user_id = ${user.id}`;
    await tx`UPDATE class_announcements SET author_id = '__deleted_user__' WHERE author_id = ${user.id}`;
    await tx`UPDATE class_audit SET actor_id = '__deleted_user__' WHERE actor_id = ${user.id}`;
    await tx`DELETE FROM comments WHERE author_id = ${user.id}`;
    await tx`DELETE FROM push_subscriptions WHERE user_id = ${user.id}`;
    await tx`DELETE FROM recording_feedback WHERE recording_id IN (SELECT id FROM recordings WHERE user_id = ${user.id})`;
    await tx`DELETE FROM recitals WHERE user_id = ${user.id}`;
    await tx`DELETE FROM ensemble_tracks WHERE user_id = ${user.id}`;
    await tx`DELETE FROM recordings WHERE user_id = ${user.id}`;
    await tx`DELETE FROM user_scores WHERE user_id = ${user.id}`;
    await tx`DELETE FROM skill_stats WHERE user_id = ${user.id}`;
    await tx`DELETE FROM ai_usage WHERE user_id = ${user.id}`;
    await tx`DELETE FROM schedules WHERE user_id = ${user.id}`;
    await tx`DELETE FROM practice_sessions WHERE user_id = ${user.id}`;
    await tx`DELETE FROM lesson_progress WHERE user_id = ${user.id}`;
    await tx`DELETE FROM test_attempts WHERE user_id = ${user.id}`;
    await tx`DELETE FROM achievements WHERE user_id = ${user.id}`;
    await tx`DELETE FROM certificates WHERE user_id = ${user.id}`;
    await tx`DELETE FROM entitlements WHERE user_id = ${user.id}`;
    await tx`DELETE FROM action_rate_limits WHERE user_id = ${user.id}`;
    await tx`DELETE FROM teacher_profiles WHERE user_id = ${user.id}`;
    // Xoá các lớp trống do user tạo; các lớp đã lưu trữ chuyển chủ về sentinel ẩn danh
    await tx`
      DELETE FROM classes
      WHERE teacher_id = ${user.id}
        AND NOT EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = classes.id)
        AND NOT EXISTS (SELECT 1 FROM assignments a WHERE a.class_id = classes.id)`;
    await tx`UPDATE classes SET teacher_id = '__deleted_user__' WHERE teacher_id = ${user.id}`;
    await tx`DELETE FROM profiles WHERE user_id = ${user.id}`;
  });

  return json({ ok: true });
}
