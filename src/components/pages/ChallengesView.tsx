import { PageTitle } from "@/components/PageTitle";
import Link from "next/link";
import type { TFn } from "@/i18n/dict";
import { Icon } from "@/components/art/Icons";

export function ChallengesView({ weekDays, league, t }: { weekDays: number; league: { name: string; xp: number }[] | null; t: TFn }) {
  const challenges = [
    { title: t("ch.c1"), progress: Math.min(5, weekDays), target: 5, href: "/practice" },
    { title: t("ch.c2"), progress: 0, target: 1, href: "/ensemble" },
    { title: t("ch.c3"), progress: 0, target: 1, href: "/intonation" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("ch.page1")} <span className="text-gradient">{t("ch.page2")}</span>
        </PageTitle>
        <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">{t("ch.intro")}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {challenges.map((c) => (
          <Link key={c.title} href={c.href} className="card space-y-3 p-4 transition hover:border-gold/40 sm:p-5">
            <div className="flex items-center gap-3">
              <Icon name="trophy" className="h-5 w-5 shrink-0 text-gold" />
              <span className="min-w-0 flex-1 font-semibold">{c.title}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">
                {c.progress}/{c.target}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-gold to-teal" style={{ width: `${(c.progress / c.target) * 100}%` }} />
            </div>
          </Link>
        ))}
      </div>

      {league && <div className="card space-y-3 p-5">
        <h2 className="font-display text-lg font-bold">{t("ch.leagueTitle")}</h2>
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
