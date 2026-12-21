import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureProfile, vnToday } from "@/lib/progress";
import { getT } from "@/i18n/server";
import { PracticeStudio } from "@/components/practice/PracticeStudio";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.practice") };
}

export default async function PracticePage() {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  const today = vnToday();

  const [todayRow] = await sql()<{ total: number }[]>`
    SELECT COALESCE(sum(minutes), 0)::int AS total
    FROM practice_sessions
    WHERE user_id = ${user.id} AND practice_date = ${today}::date`;

  const streakAlive =
    p.last_practice_date &&
    (Date.parse(today) - Date.parse(p.last_practice_date)) / 86400000 <= 1;

  return (
    <PracticeStudio
      initialTodayMin={todayRow?.total ?? 0}
      dailyGoalMin={p.daily_goal_min}
      streak={streakAlive ? p.streak : 0}
    />
  );
}
