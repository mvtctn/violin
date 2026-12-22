import { json } from "@/lib/api";
import { requireAdminApi } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { vnToday } from "@/lib/progress";

export const dynamic = "force-dynamic";

let cache: { at: number; payload: unknown } = { at: 0, payload: null };
const TTL = 5 * 60_000;

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "overview", { write: false });
  if (s instanceof Response) return s;

  if (cache.payload && Date.now() - cache.at < TTL && !new URL(req.url).searchParams.has("refresh")) {
    return json(cache.payload);
  }

  const db = sql();
  const [counts, funnel, series30d, tables, providers] = await Promise.all([
    db`
      SELECT
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__') AS total_users,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND created_at >= date_trunc('day', now(), 'Asia/Ho_Chi_Minh')) AS new_today,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND created_at >= date_trunc('day', now(), 'Asia/Ho_Chi_Minh') - interval '7 days') AS new_week,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND created_at >= date_trunc('day', now(), 'Asia/Ho_Chi_Minh') - interval '30 days') AS new_month,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND last_practice_date = ${vnToday()}::date) AS dau,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND last_practice_date >= ${vnToday()}::date - interval '7 days') AS wau,
        (SELECT COALESCE(sum(total_minutes), 0)::int FROM profiles WHERE user_id <> '__deleted_user__') AS total_minutes,
        (SELECT count(*)::int FROM lesson_progress WHERE status = 'completed') AS lessons_done,
        (SELECT count(*)::int FROM test_attempts WHERE passed = true) AS tests_passed,
        (SELECT count(*)::int FROM classes WHERE archived_at IS NULL) AS active_classes,
        (SELECT count(*)::int FROM teacher_verifications WHERE status = 'pending') AS pending_teachers,
        (SELECT count(*)::int FROM content_reports WHERE status = 'open') AS open_reports,
        (SELECT COALESCE(sum(count), 0)::int FROM ai_usage WHERE usage_date = ${vnToday()}::date) AS ai_today`,
    db`
      SELECT
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND user_id <> '__system__') AS signed_up,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND user_id <> '__system__' AND onboarded = true) AS onboarded,
        (SELECT count(DISTINCT user_id)::int FROM lesson_progress WHERE status = 'completed') AS lesson_1,
        (SELECT count(DISTINCT user_id)::int FROM recordings) AS recorded_audio,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND best_streak >= 2) AS practiced_2d,
        (SELECT count(*)::int FROM profiles WHERE user_id <> '__deleted_user__' AND last_practice_date >= ${vnToday()}::date - interval '7 days') AS wau,
        (SELECT count(DISTINCT user_id)::int FROM test_attempts WHERE level_id = 'l1' AND passed = true) AS passed_l1,
        (SELECT count(*)::int FROM profiles WHERE role = 'teacher' AND teacher_status = 'approved') AS approved_teachers`,
    db<{ d: string; signups: number; minutes: number; ai_calls: number }[]>`
      WITH days AS (
        SELECT generate_series(${vnToday()}::date - 29, ${vnToday()}::date, interval '1 day')::date AS d
      )
      SELECT
        to_char(days.d, 'YYYY-MM-DD') AS d,
        COALESCE((SELECT count(*)::int FROM profiles p WHERE p.created_at::date = days.d AND p.user_id <> '__deleted_user__'), 0) AS signups,
        COALESCE((SELECT sum(ps.minutes)::int FROM practice_sessions ps WHERE ps.practice_date = days.d), 0) AS minutes,
        COALESCE((SELECT sum(au.count)::int FROM ai_usage au WHERE au.usage_date = days.d), 0) AS ai_calls
      FROM days ORDER BY days.d ASC`,
    db<{ name: string; approx_rows: number }[]>`
      SELECT relname AS name, reltuples::int AS approx_rows
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = current_schema() AND c.relkind = 'r'
      ORDER BY reltuples DESC LIMIT 20`,
    db`SELECT id, kind, name, enabled, is_default, health_status, last_checked_at::text FROM service_providers ORDER BY kind, name`,
  ]);

  const c = counts[0] ?? {};
  const payload = {
    generatedAt: new Date().toISOString(),
    env: process.env.NODE_ENV === "production" ? "PRODUCTION" : "DEV",
    stats: {
      ...c,
      aiEstCostUsd: Number(((Number(c.ai_today ?? 0)) * 0.008).toFixed(3)),
    },
    funnel: funnel[0] ?? {},
    series30d,
    tables,
    providers,
  };
  cache = { at: Date.now(), payload };
  return json(payload);
}
