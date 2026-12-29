import { dueSkills } from "@/components/SkillReview";
import { getLang } from "@/i18n/server";
import { featureOnFor } from "@/lib/access";
import { guard, json } from "@/lib/api";
import { listArrangements, type SavedArrangement } from "@/lib/arrange/store";
import { displayName } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { FlagKey } from "@/lib/flags";
import { inappNotices, siteBanners } from "@/lib/notices";
import { getState, practiceHistory, vnToday } from "@/lib/progress";

export const dynamic = "force-dynamic";

const LINKS: [FlagKey, string][] = [
  ["remote_ensemble", "/remote-ensemble"],
  ["leaderboard", "/leaderboard"],
  ["posture_coach", "/posture"],
];

/** Toàn bộ dữ liệu riêng của người học mà các màn hình trong ứng dụng điện thoại cần, gói trong một lần gọi. */
export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const en = (await getLang()) === "en";
  const today = vnToday();
  const db = sql();
  const st = await getState(user.id, user.email, user.name);
  const [hist, schedule, sessions, [week], [certs], skills, arrangements, banners, notices, hidden, certsOn] = await Promise.all([
    practiceHistory(user.id),
    db<{ weekday: number; time: string; minutes: number; focus: string }[]>`SELECT weekday, time_of_day AS time, minutes, focus FROM schedules WHERE user_id = ${user.id} ORDER BY weekday, time_of_day`,
    db<{ d: string; minutes: number; kind: string; ref_id: string | null; note: string | null }[]>`
      SELECT to_char(practice_date, 'DD/MM/YYYY') AS d, minutes, kind, ref_id, note FROM practice_sessions WHERE user_id = ${user.id} ORDER BY created_at DESC LIMIT 15`,
    db<{ days: number }[]>`SELECT count(DISTINCT practice_date)::int AS days FROM practice_sessions WHERE user_id = ${user.id} AND practice_date >= ${today}::date - 6`,
    db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM certificates WHERE user_id = ${user.id}`,
    dueSkills(user.id, today),
    listArrangements(user.id).catch((): SavedArrangement[] => []),
    siteBanners(en),
    inappNotices(st.profile.role, en),
    Promise.all(LINKS.map(async ([key, href]) => ((await featureOnFor(key, st.profile)) ? [] : [href]))),
    featureOnFor("certificates", st.profile),
  ]);
  return json({
    name: displayName(user, st.profile.display_name),
    accountName: user.name,
    email: user.email ?? "",
    profile: st.profile,
    completed: [...st.completed],
    passedTests: [...st.passedTests],
    bestTest: [...st.bestTest],
    badges: [...st.badges],
    hist,
    schedule,
    sessions,
    weekDays: week.days,
    certsCount: certs.cnt,
    skills,
    arrangements,
    notices: [...banners, ...notices],
    hiddenLinks: hidden.flat(),
    certsOn,
  });
}
