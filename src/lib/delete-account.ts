import "server-only";
import { sql } from "@/lib/db";

/** Xoá hoặc ẩn danh toàn bộ dữ liệu của 1 user_id trong 1 transaction. */
export async function deleteUserAccountTx(userId: string) {
  const db = sql();
  await db.begin(async (tx) => {
    await tx`
      INSERT INTO profiles (user_id, display_name, role, onboarded, show_on_leaderboard, public_profile)
      VALUES ('__deleted_user__', 'Học viên đã rời', 'student', true, false, false)
      ON CONFLICT (user_id) DO NOTHING`;

    await tx`
      UPDATE submissions
      SET user_id = '__deleted_user__', anonymous_label = 'Học viên đã rời', recording_id = NULL
      WHERE user_id = ${userId}
        AND NOT EXISTS (
          SELECT 1 FROM submissions s2
          WHERE s2.assignment_id = submissions.assignment_id AND s2.user_id = '__deleted_user__'
        )`;
    await tx`DELETE FROM comments WHERE submission_id IN (SELECT id FROM submissions WHERE user_id = ${userId})`;
    await tx`DELETE FROM submissions WHERE user_id = ${userId}`;

    await tx`DELETE FROM class_attendance WHERE user_id = ${userId}`;
    await tx`DELETE FROM class_members WHERE user_id = ${userId}`;
    await tx`UPDATE class_announcements SET author_id = '__deleted_user__' WHERE author_id = ${userId}`;
    await tx`UPDATE class_audit SET actor_id = '__deleted_user__' WHERE actor_id = ${userId}`;
    await tx`DELETE FROM comments WHERE author_id = ${userId}`;
    await tx`DELETE FROM push_subscriptions WHERE user_id = ${userId}`;
    await tx`DELETE FROM recording_feedback WHERE user_id = ${userId} OR recording_id IN (SELECT id FROM recordings WHERE user_id = ${userId})`;
    await tx`DELETE FROM recitals WHERE user_id = ${userId}`;
    await tx`DELETE FROM ensemble_tracks WHERE user_id = ${userId}`;
    await tx`UPDATE ensemble_tracks SET recording_id = NULL WHERE recording_id IN (SELECT id FROM recordings WHERE user_id = ${userId})`;

    const ownedProjects = await tx<{ id: string; others: number }[]>`
      SELECT ep.id,
        (SELECT count(*)::int FROM ensemble_tracks et WHERE et.project_id = ep.id AND et.user_id <> ${userId}) AS others
      FROM ensemble_projects ep
      WHERE ep.owner_id = ${userId}`;
    for (const ep of ownedProjects) {
      if (ep.others > 0) {
        await tx`UPDATE ensemble_projects SET owner_id = '__deleted_user__' WHERE id = ${ep.id}`;
      } else {
        await tx`DELETE FROM ensemble_tracks WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_projects WHERE id = ${ep.id}`;
      }
    }

    await tx`DELETE FROM recordings WHERE user_id = ${userId}`;
    await tx`DELETE FROM user_scores WHERE user_id = ${userId}`;
    await tx`DELETE FROM skill_stats WHERE user_id = ${userId}`;
    await tx`DELETE FROM ai_usage WHERE user_id = ${userId}`;
    await tx`DELETE FROM schedules WHERE user_id = ${userId}`;
    await tx`DELETE FROM practice_sessions WHERE user_id = ${userId}`;
    await tx`DELETE FROM lesson_progress WHERE user_id = ${userId}`;
    await tx`DELETE FROM test_attempts WHERE user_id = ${userId}`;
    await tx`DELETE FROM achievements WHERE user_id = ${userId}`;
    await tx`DELETE FROM certificates WHERE user_id = ${userId}`;
    await tx`DELETE FROM entitlements WHERE user_id = ${userId}`;
    await tx`DELETE FROM action_rate_limits WHERE user_id = ${userId}`;
    await tx`DELETE FROM teacher_profiles WHERE user_id = ${userId}`;
    await tx`DELETE FROM teacher_application_files WHERE application_id IN (SELECT id FROM teacher_applications WHERE user_id = ${userId})`;
    await tx`UPDATE teacher_applications SET reviewer_id = '__deleted_user__' WHERE reviewer_id = ${userId}`;
    await tx`DELETE FROM teacher_applications WHERE user_id = ${userId}`;
    await tx`DELETE FROM teacher_verifications WHERE user_id = ${userId}`;
    await tx`UPDATE teacher_verifications SET reviewer_id = '__deleted_user__' WHERE reviewer_id = ${userId}`;
    await tx`DELETE FROM admin_audit WHERE actor_id = ${userId}`;
    await tx`DELETE FROM parental_consents WHERE child_user_id = ${userId}`;

    const ownedClasses = await tx<{ id: string; has_assign: boolean; has_members: boolean }[]>`
      SELECT c.id,
        EXISTS (SELECT 1 FROM assignments a WHERE a.class_id = c.id) AS has_assign,
        EXISTS (SELECT 1 FROM class_members m WHERE m.class_id = c.id) AS has_members
      FROM classes c
      WHERE c.teacher_id = ${userId}`;
    for (const c of ownedClasses) {
      if (c.has_assign || c.has_members) {
        await tx`UPDATE classes SET teacher_id = '__deleted_user__', archived_at = COALESCE(archived_at, now()), join_mode = 'closed' WHERE id = ${c.id}`;
      } else {
        await tx`DELETE FROM class_attendance WHERE event_id IN (SELECT id FROM class_events WHERE class_id = ${c.id})`;
        await tx`DELETE FROM class_events WHERE class_id = ${c.id}`;
        await tx`DELETE FROM class_announcements WHERE class_id = ${c.id}`;
        await tx`DELETE FROM class_audit WHERE class_id = ${c.id}`;
        await tx`DELETE FROM classes WHERE id = ${c.id}`;
      }
    }

    await tx`DELETE FROM profiles WHERE user_id = ${userId}`;
  });
}
