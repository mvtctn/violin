import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureProfile, vnToday } from "@/lib/progress";
import { featureOnFor } from "@/lib/access";
import { getT } from "@/i18n/server";
import { Icon } from "@/components/art/Icons";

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

  const challenges = [
    { title: t("ch.c1"), progress: Math.min(5, week_days), target: 5, href: "/practice" },
    { title: t("ch.c2"), progress: 0, target: 1, href: "/ensemble" },
    { title: t("ch.c3"), progress: 0, target: 1, href: "/intonation" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("ch.page1")} <span className="text-gradient">{t("ch.page2")}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t("ch.intro")}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {challenges.map((c) => (
          <Link key={c.title} href={c.href} className="card space-y-3 p-5 transition hover:border-gold/40">
            <Icon name="trophy" className="h-6 w-6 text-gold" />
            <div className="font-semibold">{c.title}</div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-gold to-teal" style={{ width: `${(c.progress / c.target) * 100}%` }} />
            </div>
            <div className="text-xs text-muted">{c.progress} / {c.target}</div>
          </Link>
        ))}
      </div>

      {boardOn && <div className="card space-y-3 p-5">
        <h2 className="font-display text-xl text-gold">{t("ch.leagueTitle")}</h2>
        <ul className="divide-y divide-white/5 text-sm">
          {league.map((r, i) => (
            <li key={i} className="flex items-center justify-between py-2">
              <span>
                <b className="mr-3 inline-block w-6 text-muted">#{i + 1}</b>
                {r.name}
              </span>
              <span className="font-semibold text-gold">{r.xp} XP</span>
            </li>
          ))}
        </ul>
      </div>}
    </div>
  );
}
