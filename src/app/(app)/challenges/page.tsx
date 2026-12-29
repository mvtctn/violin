import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureProfile, vnToday } from "@/lib/progress";
import { featureOnFor } from "@/lib/access";
import { getT } from "@/i18n/server";
import { ChallengesView } from "@/components/pages/ChallengesView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.challenges") };
}

export default async function ChallengesPage() {
  const [user, { t }] = await Promise.all([requireUser(), getT()]);
  const boardOn = await featureOnFor("leaderboard", await ensureProfile(user.id, user.email, user.name));
  const [{ week_days }] = await sql()<{ week_days: number }[]>`
    SELECT count(DISTINCT practice_date)::int AS week_days
    FROM practice_sessions
    WHERE user_id = ${user.id} AND practice_date >= ${vnToday()}::date - 6`;

  const league = await sql()<{ name: string; xp: number }[]>`
    SELECT
      CASE WHEN p.show_on_leaderboard THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
           ELSE 'Violinist #' || substr(p.user_id, 1, 4) END AS name,
      p.xp
    FROM profiles p
    ORDER BY p.xp DESC
    LIMIT 25`;

  return <ChallengesView weekDays={week_days} league={boardOn ? league : null} t={t} />;
}
