import "server-only";
import { sql } from "./db";
import { ALL_LESSONS, LEVELS } from "@/content/curriculum";
import { BoundedTtlCache, cached } from "./cache";
import { isFeatureOn } from "./flags";
import type { TeacherStatus } from "./class-auth";

/** Đang đóng đăng ký và người này chưa có tài khoản. */
export class SignupsClosedError extends Error {}

const g = globalThis as unknown as { __violinProfileCache?: BoundedTtlCache<Profile> };
function profileCache() {
  if (!g.__violinProfileCache) g.__violinProfileCache = new BoundedTtlCache<Profile>(5000, 45_000);
  return g.__violinProfileCache;
}

export function invalidateProfileCache(userId: string) {
  profileCache().delete(userId);
}

export type Profile = {
  user_id: string;
  email: string | null;
  display_name: string;
  xp: number;
  streak: number;
  best_streak: number;
  last_practice_date: string | null;
  daily_goal_min: number;
  total_minutes: number;
  show_on_leaderboard: boolean;
  role: "student" | "teacher";
  onboarded: boolean;
  avatar_data: string | null;
  bio: string | null;
  city: string | null;
  skill_level: string | null;
  goals: string[];
  instrument_size: string | null;
  practice_reminder: boolean;
  locale: string | null;
  timezone: string;
  is_minor: boolean;
  public_profile: boolean;
  handle: string | null;
  show_certificates: boolean;
  is_admin: boolean;
  admin_role: "owner" | "admin" | "support" | "finance" | null;
  suspended_at: string | null;
  guardian_status: "none" | "pending" | "granted" | "denied" | "revoked";
  teacher_status: TeacherStatus;
  teacher_grace_until: string | null;
};

/** Ngày hiện tại theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function vnToday(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);
}
function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86400000);
}

export async function ensureProfile(userId: string, email: string | null, name: string | null): Promise<Profile> {
  return cached(profileCache(), userId, async () => {
    const db = sql();
    if (!(await isFeatureOn("signups", { id: userId }))) {
      const [known] = await db<{ user_id: string }[]>`SELECT user_id FROM profiles WHERE user_id = ${userId}`;
      if (!known) throw new SignupsClosedError();
    }
    const rows = await db<Profile[]>`
      INSERT INTO profiles (user_id, email, display_name)
      VALUES (${userId}, ${email}, ${(name ?? "").slice(0, 60)})
      ON CONFLICT (user_id) DO UPDATE SET email = COALESCE(EXCLUDED.email, profiles.email)
      RETURNING
        user_id, email, display_name, xp, streak, best_streak,
        to_char(last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
        daily_goal_min, total_minutes, show_on_leaderboard,
        role, onboarded, avatar_data, bio, city, skill_level, goals,
        instrument_size, practice_reminder, locale, timezone,
        is_minor, public_profile, handle, show_certificates, is_admin, admin_role, suspended_at::text, guardian_status,
        teacher_status, teacher_grace_until::text`;
    return rows[0];
  });
}

export type LearnerState = {
  profile: Profile;
  completed: Map<string, { best_score: number; self: boolean }>;
  passedTests: Set<string>;
  bestTest: Map<string, number>;
  badges: Map<string, string>;
};

export async function getState(userId: string, email: string | null, name: string | null): Promise<LearnerState> {
  const db = sql();
  // Bản sao: hồ sơ trong cache dùng chung cho mọi yêu cầu, không được sửa trực tiếp
  const profile = { ...(await ensureProfile(userId, email, name)) };
  const [lp, tests, badges] = await Promise.all([
    db<{ lesson_id: string; best_score: number; self_reported: boolean }[]>`SELECT lesson_id, best_score, self_reported FROM lesson_progress WHERE user_id = ${userId} AND status = 'completed'`,
    db<{ level_id: string; best: number; passed: boolean }[]>`
      SELECT level_id, max(round(score * 100.0 / total))::int AS best, bool_or(passed) AS passed
      FROM test_attempts WHERE user_id = ${userId} GROUP BY level_id`,
    db<{ badge_id: string; earned_at: Date }[]>`SELECT badge_id, earned_at FROM achievements WHERE user_id = ${userId}`,
  ]);
  // Chuỗi ngày bị đứt nếu hôm qua không tập.
  if (profile.last_practice_date && dayDiff(vnToday(), profile.last_practice_date) > 1) profile.streak = 0;
  return {
    profile,
    completed: new Map(lp.map((r) => [r.lesson_id, { best_score: r.best_score, self: r.self_reported }])),
    passedTests: new Set(tests.filter((t) => t.passed).map((t) => t.level_id)),
    bestTest: new Map(tests.map((t) => [t.level_id, t.best])),
    badges: new Map(badges.map((b) => [b.badge_id, b.earned_at.toISOString()])),
  };
}

/** Bài học mở khi: là bài đầu tiên, hoặc bài trước đã xong; bài đầu cấp N>1 cần đậu bài kiểm tra cấp N-1. */
export function isLessonUnlocked(state: Pick<LearnerState, "completed" | "passedTests">, lessonId: string): boolean {
  const idx = ALL_LESSONS.findIndex((l) => l.id === lessonId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  const cur = ALL_LESSONS[idx];
  const prev = ALL_LESSONS[idx - 1];
  if (prev.levelId !== cur.levelId) return state.passedTests.has(prev.levelId);
  return state.completed.has(prev.id);
}

export function isTestUnlocked(state: Pick<LearnerState, "completed">, levelId: string): boolean {
  const lvl = LEVELS.find((l) => l.id === levelId);
  return !!lvl && lvl.lessons.every((l) => state.completed.has(l.id));
}

export function nextLesson(state: LearnerState) {
  for (const l of ALL_LESSONS) {
    if (!state.completed.has(l.id)) return isLessonUnlocked(state, l.id) ? { kind: "lesson" as const, lesson: l } : null;
    const lvl = LEVELS.find((x) => x.id === l.levelId)!;
    const last = lvl.lessons[lvl.lessons.length - 1];
    if (l.id === last.id && !state.passedTests.has(lvl.id)) return { kind: "test" as const, level: lvl };
  }
  return null;
}

/** Ghi nhận hoạt động hôm nay: cập nhật chuỗi ngày, cộng XP và phút. Trả profile mới. */
export async function touchPractice(userId: string, addXp: number, addMinutes: number) {
  const db = sql();
  const today = vnToday();
  const [p] = await db<{ streak: number; last: string | null }[]>`
    SELECT streak, to_char(last_practice_date, 'YYYY-MM-DD') AS last FROM profiles WHERE user_id = ${userId} FOR UPDATE`;
  let streak = p?.streak ?? 0;
  if (!p?.last) streak = 1;
  else {
    const diff = dayDiff(today, p.last);
    if (diff === 1) streak += 1;
    else if (diff > 1) streak = 1;
    else if (streak === 0) streak = 1;
  }
  const [row] = await db<{ xp: number; streak: number; total_minutes: number }[]>`
    UPDATE profiles SET xp = xp + ${addXp}, total_minutes = total_minutes + ${addMinutes}, streak = ${streak},
      best_streak = GREATEST(best_streak, ${streak}), last_practice_date = ${today}::date, updated_at = now()
    WHERE user_id = ${userId} RETURNING xp, streak, total_minutes`;
  invalidateProfileCache(userId);
  return row;
}

export async function award(userId: string, ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const db = sql();
  const rows = await db<{ badge_id: string }[]>`
    INSERT INTO achievements ${db(ids.map((id) => ({ user_id: userId, badge_id: id })))}
    ON CONFLICT DO NOTHING RETURNING badge_id`;
  return rows.map((r) => r.badge_id);
}

export function streakBadges(streak: number, minutes: number) {
  const ids: string[] = [];
  if (streak >= 3) ids.push("streak-3");
  if (streak >= 7) ids.push("streak-7");
  if (streak >= 30) ids.push("streak-30");
  if (minutes >= 60) ids.push("minutes-60");
  if (minutes >= 600) ids.push("minutes-600");
  return ids;
}

export async function practiceHistory(userId: string, days = 84) {
  const db = sql();
  return db<{ d: string; minutes: number }[]>`
    SELECT to_char(practice_date, 'YYYY-MM-DD') AS d, sum(minutes)::int AS minutes
    FROM practice_sessions WHERE user_id = ${userId} AND practice_date >= ${vnToday()}::date - ${days}::int
    GROUP BY practice_date ORDER BY practice_date`;
}
