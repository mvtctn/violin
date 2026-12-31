import "server-only";
import { revokeApple } from "@/lib/apple-auth";
import { sql } from "@/lib/db";
import { invalidateProfileCache } from "@/lib/progress";
import { markDeleted, userHash } from "@/lib/revoked";

/** Chủ hệ thống cuối cùng không được xóa: sẽ không còn ai quản trị. */
export class LastOwnerError extends Error {
  constructor() {
    super("cannot_delete_last_owner");
  }
}

/** Xoá hoặc ẩn danh toàn bộ dữ liệu của 1 user_id trong 1 transaction. */
export async function deleteUserAccountTx(userId: string) {
  const db = sql();
  let appleTokens: string[] = [];
  await db.begin(async (tx) => {
    // Khóa các dòng chủ hệ thống để hai người không cùng lúc tự xóa
    const owners = await tx<{ user_id: string; suspended: boolean }[]>`
      SELECT user_id, suspended_at IS NOT NULL AS suspended FROM profiles
      WHERE admin_role = 'owner' OR (admin_role IS NULL AND is_admin)
      ORDER BY user_id FOR UPDATE`;
    if (owners.some((o) => o.user_id === userId) && !owners.some((o) => o.user_id !== userId && !o.suspended)) throw new LastOwnerError();

    await tx`
      INSERT INTO deleted_accounts (user_hash) VALUES (${userHash(userId)})
      ON CONFLICT (user_hash) DO UPDATE SET deleted_at = now()`;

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
    // Phòng học trực tiếp: còn dòng nào trỏ tới hồ sơ thì lệnh xóa hồ sơ ở cuối bị chặn
    await tx`DELETE FROM class_live_signals WHERE from_user_id = ${userId} OR to_user_id = ${userId}`;
    await tx`DELETE FROM class_live_participants WHERE user_id = ${userId}`;
    await tx`UPDATE class_live_sessions SET host_id = '__deleted_user__', status = 'ended', ended_at = COALESCE(ended_at, now()) WHERE host_id = ${userId}`;
    await tx`DELETE FROM class_members WHERE user_id = ${userId}`;
    await tx`UPDATE class_announcements SET author_id = '__deleted_user__' WHERE author_id = ${userId}`;
    await tx`UPDATE class_audit SET actor_id = '__deleted_user__' WHERE actor_id = ${userId}`;
    await tx`DELETE FROM comments WHERE author_id = ${userId}`;
    await tx`DELETE FROM push_subscriptions WHERE user_id = ${userId}`;
    await tx`DELETE FROM recording_feedback WHERE user_id = ${userId} OR recording_id IN (SELECT id FROM recordings WHERE user_id = ${userId})`;
    await tx`DELETE FROM recitals WHERE user_id = ${userId}`;
    await tx`DELETE FROM ensemble_tracks WHERE user_id = ${userId}`;
    await tx`UPDATE ensemble_tracks SET recording_id = NULL WHERE recording_id IN (SELECT id FROM recordings WHERE user_id = ${userId})`;

    // v3.5-v3.8 ensemble studio tables
    await tx`DELETE FROM ensemble_comments WHERE author_id = ${userId}`;
    await tx`DELETE FROM ensemble_signals WHERE from_user = ${userId}`;
    await tx`DELETE FROM ensemble_live_events WHERE user_id = ${userId}`;
    await tx`DELETE FROM ensemble_live_participants WHERE user_id = ${userId}`;
    await tx`DELETE FROM ensemble_clips WHERE take_id IN (SELECT id FROM ensemble_takes WHERE user_id = ${userId})`;
    await tx`DELETE FROM ensemble_take_chunks WHERE take_id IN (SELECT id FROM ensemble_takes WHERE user_id = ${userId})`;
    await tx`DELETE FROM ensemble_takes WHERE user_id = ${userId}`;
    await tx`UPDATE ensemble_parts SET assigned_user_id = NULL WHERE assigned_user_id = ${userId}`;
    await tx`DELETE FROM ensemble_members WHERE user_id = ${userId}`;
    await tx`UPDATE ensemble_exports SET created_by = '__deleted_user__' WHERE created_by = ${userId}`;
    await tx`UPDATE ensemble_live_sessions SET host_id = '__deleted_user__', status = 'ended', ended_at = COALESCE(ended_at, now()) WHERE host_id = ${userId}`;

    const ownedProjects = await tx<{ id: string; others: number }[]>`
      SELECT ep.id,
        (
          (SELECT count(*)::int FROM ensemble_tracks et WHERE et.project_id = ep.id AND et.user_id <> ${userId}) +
          (SELECT count(*)::int FROM ensemble_members em WHERE em.project_id = ep.id AND em.user_id <> ${userId}) +
          (SELECT count(*)::int FROM ensemble_takes tk WHERE tk.project_id = ep.id AND tk.user_id <> ${userId})
        ) AS others
      FROM ensemble_projects ep
      WHERE ep.owner_id = ${userId}`;
    for (const ep of ownedProjects) {
      if (ep.others > 0) {
        await tx`UPDATE ensemble_projects SET owner_id = '__deleted_user__' WHERE id = ${ep.id}`;
      } else {
        await tx`DELETE FROM ensemble_signals WHERE session_id IN (SELECT id FROM ensemble_live_sessions WHERE project_id = ${ep.id})`;
        await tx`DELETE FROM ensemble_live_events WHERE session_id IN (SELECT id FROM ensemble_live_sessions WHERE project_id = ${ep.id})`;
        await tx`DELETE FROM ensemble_live_participants WHERE session_id IN (SELECT id FROM ensemble_live_sessions WHERE project_id = ${ep.id})`;
        await tx`DELETE FROM ensemble_live_sessions WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_comments WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_exports WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_clips WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_take_chunks WHERE take_id IN (SELECT id FROM ensemble_takes WHERE project_id = ${ep.id})`;
        await tx`DELETE FROM ensemble_takes WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_parts WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_members WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_tracks WHERE project_id = ${ep.id}`;
        await tx`DELETE FROM ensemble_projects WHERE id = ${ep.id}`;
      }
    }

    await tx`DELETE FROM user_blocks WHERE blocker_id = ${userId} OR blocked_id = ${userId}`;

    // Admin / system audit tables referencing profiles(user_id)
    await tx`DELETE FROM content_reports WHERE reporter_id = ${userId}`;
    await tx`UPDATE content_reports SET handled_by = '__deleted_user__' WHERE handled_by = ${userId}`;
    await tx`UPDATE broadcasts SET created_by = '__deleted_user__' WHERE created_by = ${userId}`;
    await tx`UPDATE site_banners SET created_by = '__deleted_user__' WHERE created_by = ${userId}`;
    await tx`UPDATE coupons SET created_by = '__deleted_user__' WHERE created_by = ${userId}`;
    await tx`UPDATE secrets SET created_by = '__deleted_user__' WHERE created_by = ${userId}`;
    await tx`UPDATE plan_price_history SET changed_by = '__deleted_user__' WHERE changed_by = ${userId}`;
    await tx`UPDATE app_settings SET updated_by = NULL WHERE updated_by = ${userId}`;

    await tx`DELETE FROM recordings WHERE user_id = ${userId}`;
    await tx`DELETE FROM arrangements WHERE user_id = ${userId}`;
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
    // Nhật ký quản trị phải còn để đối chiếu: chỉ ẩn danh người thực hiện
    await tx`UPDATE admin_audit SET actor_id = '__deleted_user__' WHERE actor_id = ${userId}`;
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

    const apple = await tx<{ refresh_token: string | null }[]>`DELETE FROM apple_accounts WHERE user_id = ${userId} RETURNING refresh_token`;
    appleTokens = apple.flatMap((a) => a.refresh_token ?? []);

    await tx`DELETE FROM profiles WHERE user_id = ${userId}`;
  });
  markDeleted(userId);
  invalidateProfileCache(userId);
  // Dữ liệu ở Violit đã xóa xong: Apple không trả lời thì cũng không báo lỗi cho người dùng
  for (const t of appleTokens) {
    if (!(await revokeApple(t).catch(() => false))) console.error("[apple] chưa hủy được quyền đăng nhập khi xóa tài khoản");
  }
}
