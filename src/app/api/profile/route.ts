import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { invalidateProfileCache } from "@/lib/progress";
import { cleanPublic, cleanText, isValidAvatarData, sanitizeHandle } from "@/lib/invite";

export const dynamic = "force-dynamic";

const isTimezone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const teacherSchema = z.object({
  headline: z.string().max(120).nullable().optional(),
  experienceYears: z.number().int().min(0).max(70).nullable().optional(),
  teachingLevels: z.array(z.string().max(32)).max(10).optional(),
  languages: z.array(z.string().max(16)).max(8).optional(),
  contactNote: z.string().max(240).nullable().optional(),
});

const patchSchema = z.object({
  displayName: z.string().trim().max(60).optional(),
  dailyGoal: z.number().int().min(5).max(180).optional(),
  showOnLeaderboard: z.boolean().optional(),
  publicProfile: z.boolean().optional(),
  showCertificates: z.boolean().optional(),
  isMinor: z.boolean().optional(),
  stopTeaching: z.boolean().optional(),
  onboarded: z.boolean().optional(),
  avatarData: z.string().nullable().optional(),
  bio: z.string().max(280).nullable().optional(),
  city: z.string().max(60).nullable().optional(),
  skillLevel: z.enum(["new", "beginner", "intermediate", "advanced"]).nullable().optional(),
  goals: z.array(z.string().max(40)).max(8).optional(),
  instrumentSize: z.enum(["4/4", "3/4", "1/2", "1/4", "unknown"]).nullable().optional(),
  practiceReminder: z.boolean().optional(),
  locale: z.enum(["vi", "en"]).nullable().optional(),
  timezone: z.string().max(64).optional(),
  handle: z.string().max(32).nullable().optional(),
  teacherProfile: teacherSchema.optional(),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const db = sql();
  const [profile] = await db`
    SELECT
      user_id, display_name, xp, streak, best_streak,
      to_char(last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
      daily_goal_min, total_minutes, show_on_leaderboard,
      role, teacher_status, teacher_grace_until::text, onboarded, avatar_data, bio, city, skill_level, goals,
      instrument_size, practice_reminder, locale, timezone,
      is_minor, public_profile, handle, show_certificates
    FROM profiles WHERE user_id = ${user.id}`;
  const [teacher] = await db`
    SELECT headline, experience_years, teaching_levels, languages, contact_note, verified
    FROM teacher_profiles WHERE user_id = ${user.id}`;
  const [activeClasses] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt FROM classes WHERE teacher_id = ${user.id} AND archived_at IS NULL`;
  return json({
    profile,
    teacherProfile: teacher ?? null,
    activeOwnedClasses: activeClasses?.cnt ?? 0,
  });
}

export async function PATCH(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request", issues: parsed.error.issues.length }, 400);
  const d = parsed.data;
  const db = sql();

  if (d.avatarData !== undefined && !isValidAvatarData(d.avatarData)) {
    return json({ error: "avatar_too_large_or_invalid" }, 400);
  }

  const [cur] = await db<{
    role: string;
    teacher_status: string;
    is_minor: boolean;
    guardian_status: string;
    show_on_leaderboard: boolean;
    public_profile: boolean;
  }[]>`SELECT role, teacher_status, is_minor, guardian_status, show_on_leaderboard, public_profile FROM profiles WHERE user_id = ${user.id}`;
  if (!cur) return json({ error: "not_found" }, 404);

  // Bảo vệ trẻ em: người dùng chỉ được tự chuyển false -> true, không được tự tắt is_minor khi đã bật hoặc đang có luồng phụ huynh.
  if (d.isMinor === false && (cur.is_minor || cur.guardian_status !== "none")) {
    return json({ error: "minor_status_locked" }, 403);
  }

  // Không cho phép tự nâng quyền lên giáo viên. Chỉ cho phép ngừng dạy (stopTeaching) khi không còn lớp hoạt động.
  let nextRole: string | undefined = undefined;
  let nextTeacherStatus: string | undefined = undefined;
  let clearGrace = false;
  if (d.stopTeaching && (cur.role === "teacher" || cur.teacher_status === "approved")) {
    const [active] = await db<{ cnt: number }[]>`
      SELECT count(*)::int AS cnt FROM classes WHERE teacher_id = ${user.id} AND archived_at IS NULL`;
    if ((active?.cnt ?? 0) > 0) {
      return json({ error: "teacher_has_active_classes" }, 409);
    }
    await db`
      UPDATE class_members
      SET status = 'left'
      WHERE user_id = ${user.id} AND member_role = 'co_teacher' AND status = 'active'`;
    nextRole = "student";
    nextTeacherStatus = "none";
    clearGrace = true;
  }

  let nextHandle: string | null | undefined = undefined;
  if (d.handle !== undefined) {
    if (!d.handle) {
      nextHandle = null;
    } else {
      const h = sanitizeHandle(d.handle);
      if (!h) return json({ error: "invalid_handle" }, 400);
      const [taken] = await db<{ user_id: string }[]>`
        SELECT user_id FROM profiles WHERE lower(handle) = ${h} AND user_id <> ${user.id}`;
      if (taken) return json({ error: "handle_taken" }, 409);
      nextHandle = h;
    }
  }

  const nextMinor = d.isMinor === true ? true : cur.is_minor;
  const nextShowLb = nextMinor ? false : (d.showOnLeaderboard ?? cur.show_on_leaderboard);
  const nextPublic = nextMinor ? false : (d.publicProfile ?? cur.public_profile);

  const updates: Record<string, unknown> = {
    updated_at: new Date(),
    is_minor: nextMinor,
    show_on_leaderboard: nextShowLb,
    public_profile: nextPublic,
  };
  if (d.displayName !== undefined) updates.display_name = cleanPublic(d.displayName, 60);
  if (d.dailyGoal !== undefined) updates.daily_goal_min = d.dailyGoal;
  if (d.showCertificates !== undefined) updates.show_certificates = d.showCertificates;
  if (nextRole !== undefined) updates.role = nextRole;
  if (nextTeacherStatus !== undefined) updates.teacher_status = nextTeacherStatus;
  if (clearGrace) updates.teacher_grace_until = null;
  if (d.onboarded !== undefined) updates.onboarded = d.onboarded;
  if (d.avatarData !== undefined) updates.avatar_data = d.avatarData;
  if (d.bio !== undefined) updates.bio = d.bio ? cleanPublic(d.bio, 280) : null;
  if (d.city !== undefined) updates.city = d.city ? cleanPublic(d.city, 60) : null;
  if (d.skillLevel !== undefined) updates.skill_level = d.skillLevel;
  if (d.goals !== undefined) updates.goals = d.goals.map((g) => cleanText(g, 40)).filter(Boolean);
  if (d.instrumentSize !== undefined) updates.instrument_size = d.instrumentSize;
  if (d.practiceReminder !== undefined) updates.practice_reminder = d.practiceReminder;
  if (d.locale !== undefined) updates.locale = d.locale;
  if (d.timezone !== undefined) {
    const tz = cleanText(d.timezone, 64) || "Asia/Ho_Chi_Minh";
    if (!isTimezone(tz)) return json({ error: "invalid_timezone" }, 400);
    updates.timezone = tz;
  }
  if (nextHandle !== undefined) updates.handle = nextHandle;

  await db`UPDATE profiles SET ${db(updates)} WHERE user_id = ${user.id}`;
  invalidateProfileCache(user.id);

  if (d.teacherProfile && cur.teacher_status === "approved") {
    const tp = d.teacherProfile;
    const headline = tp.headline ? cleanPublic(tp.headline, 120) : null;
    const exp = tp.experienceYears ?? null;
    const levels = (tp.teachingLevels ?? []).map((x) => cleanText(x, 32)).filter(Boolean);
    const langs = (tp.languages ?? []).map((x) => cleanText(x, 16)).filter(Boolean);
    const contact = tp.contactNote ? cleanText(tp.contactNote, 240) : null;
    await db`
      INSERT INTO teacher_profiles (user_id, headline, experience_years, teaching_levels, languages, contact_note, updated_at)
      VALUES (${user.id}, ${headline}, ${exp}, ${levels}, ${langs}, ${contact}, now())
      ON CONFLICT (user_id) DO UPDATE SET
        headline = EXCLUDED.headline,
        experience_years = EXCLUDED.experience_years,
        teaching_levels = EXCLUDED.teaching_levels,
        languages = EXCLUDED.languages,
        contact_note = EXCLUDED.contact_note,
        updated_at = now()`;
  }

  return json({ ok: true, isMinor: nextMinor, showOnLeaderboard: nextShowLb, publicProfile: nextPublic });
}
