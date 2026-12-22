import { guard } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Xuất dữ liệu JSON của chính người dùng hiện tại (đúng tên cột schema thật, không kèm audio bytea hay dữ liệu người khác). */
export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const db = sql();

  const [
    profile,
    teacherProfile,
    lessonProgress,
    testAttempts,
    practiceSessions,
    schedules,
    achievements,
    recordings,
    certificates,
    skillStats,
    arrangements,
  ] = await Promise.all([
    db`SELECT user_id, display_name, role, bio, city, skill_level, goals, instrument_size, daily_goal_min, xp, streak, best_streak, total_minutes, timezone, locale, is_minor, guardian_status, show_on_leaderboard, public_profile, handle, created_at FROM profiles WHERE user_id = ${user.id}`,
    db`SELECT headline, experience_years, teaching_levels, languages, contact_note, verified FROM teacher_profiles WHERE user_id = ${user.id}`,
    db`SELECT lesson_id, status, best_score, attempts, completed_at FROM lesson_progress WHERE user_id = ${user.id}`,
    db`SELECT level_id, score, total, passed, created_at FROM test_attempts WHERE user_id = ${user.id} ORDER BY created_at DESC`,
    db`SELECT practice_date, minutes, kind, note, created_at FROM practice_sessions WHERE user_id = ${user.id} ORDER BY practice_date DESC`,
    db`SELECT weekday, time_of_day, minutes, focus FROM schedules WHERE user_id = ${user.id} ORDER BY weekday, time_of_day`,
    db`SELECT badge_id, earned_at FROM achievements WHERE user_id = ${user.id}`,
    db`SELECT id, lesson_id, title, mime, duration_ms, size_bytes, created_at FROM recordings WHERE user_id = ${user.id} ORDER BY created_at DESC`,
    db`SELECT code, level_id, issued_at FROM certificates WHERE user_id = ${user.id}`,
    db`SELECT skill_key, accuracy, attempts, ease_factor, interval_days, next_review_date FROM skill_stats WHERE user_id = ${user.id}`,
    db`SELECT title, doc, created_at, updated_at FROM arrangements WHERE user_id = ${user.id} ORDER BY updated_at DESC`,
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Violit",
    profile: profile[0] ?? null,
    teacherProfile: teacherProfile[0] ?? null,
    lessonProgress,
    testAttempts,
    practiceSessions,
    schedules,
    achievements,
    recordings,
    certificates,
    skillStats,
    arrangements,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="violit-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
