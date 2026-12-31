import { PageTitle } from "@/components/PageTitle";
import Link from "next/link";
import { levelsFor, rankForLang } from "@/content/localize";
import { vnToday } from "@/lib/unlock";
import type { Lang, TFn } from "@/i18n/dict";
import { Icon } from "@/components/art/Icons";
import { ReportButton } from "@/components/ReportUser";

export type BoardRow = {
  isMe: boolean;
  name: string;
  xp: number;
  streak: number;
  best_streak: number;
  total_minutes: number;
  last_practice_date: string | null;
  lessons_done: number;
  badges_count: number;
  max_passed_order: number;
};

type Props = { rows: BoardRow[]; total: number; me: BoardRow | null; myPos: number | null; lang: Lang; t: TFn };

export function LeaderboardView({ rows, total, me, myPos, lang, t }: Props) {
  const levels = levelsFor(lang);
  const today = vnToday();
  const liveStreak = (r: BoardRow) => (r.last_practice_date && (Date.parse(today) - Date.parse(r.last_practice_date)) / 86400000 <= 1 ? r.streak : 0);
  const currentLevelFor = (r: BoardRow) => {
    const ord = Math.min(levels.length, r.max_passed_order + 1);
    return levels.find((l) => l.order === ord) ?? levels[0];
  };

  const top3 = rows.slice(0, 3);
  const podiumOrder = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;
  const podiumStyle = (pos: number) =>
    pos === 1
      ? { ring: "border-gold/60 bg-gradient-to-b from-gold/20 via-gold/5 to-transparent shadow-xl shadow-gold/10", badge: "bg-gradient-to-br from-gold to-amber text-ink", icon: "crown", scale: "md:-translate-y-3" }
      : pos === 2
        ? { ring: "border-slate-300/40 bg-gradient-to-b from-slate-300/15 to-transparent", badge: "bg-slate-200 text-stone-900", icon: "trophy", scale: "" }
        : { ring: "border-amber-700/50 bg-gradient-to-b from-amber-700/20 to-transparent", badge: "bg-amber-600 text-white", icon: "star", scale: "" };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle>
            {t("lb.title1")} <span className="text-gradient">{t("lb.title2")}</span>
          </PageTitle>
          <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">{t("lb.intro")}</p>
          <p className="mt-1.5 text-xs text-muted">
            {t("lb.privacy")}{" "}
            <Link href="/profile" className="text-gold underline hover:text-amber">
              {t("lb.privacyLink")}
            </Link>
          </p>
        </div>
        <Link href="/practice" className="btn btn-gold hidden sm:inline-flex">
          {t("nav.practice")}
        </Link>
      </div>

      {/* Your Standing Banner */}
      {me && myPos && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-gold/35 p-4 sm:p-5">
          <div className="flex items-center gap-4">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gold font-display text-lg font-bold text-ink">#{myPos}</div>
            <div>
              <div className="text-xs text-muted">{t("lb.yourRank")}</div>
              <div className="font-display text-xl font-bold">
                {t("lb.rankPos", { n: myPos })} <span className="text-sm font-normal text-muted">· {t("lb.ofTotal", { n: total })}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="chip !border-gold/40 !bg-gold/15 text-gold">
              <Icon name="star" className="h-3.5 w-3.5" /> {me.xp} XP
            </span>
            <span className="chip">
              <Icon name="flame" className="h-3.5 w-3.5 text-amber" /> {t("d.days", { n: liveStreak(me) })}
            </span>
            <span className="chip">{rankForLang(me.xp, lang).title}</span>
          </div>
        </div>
      )}

      {/* Top 3 Podium */}
      {top3.length > 0 && (
        <section className="hidden gap-4 pt-2 md:grid md:grid-cols-3">
          {podiumOrder.map((r) => {
            const pos = rows.indexOf(r) + 1;
            const st = podiumStyle(pos);
            const rk = rankForLang(r.xp, lang);
            const lv = currentLevelFor(r);
            const streak = liveStreak(r);
            const isMe = r.isMe;
            return (
              <div key={rows.indexOf(r)} className={`card relative overflow-hidden p-6 text-center transition hover:-translate-y-1 ${st.ring} ${st.scale}`}>
                <div className="mx-auto flex items-center justify-center">
                  <span className={`grid h-14 w-14 place-items-center rounded-2xl font-display text-2xl font-bold shadow-lg ${st.badge}`}>
                    <Icon name={st.icon} className="h-7 w-7" />
                  </span>
                </div>
                <div className="mt-3 text-xs font-bold tracking-widest text-muted uppercase">
                  #{pos} · {rk.title}
                </div>
                <h2 className="mt-1 truncate font-display text-2xl font-bold">
                  {r.name} {isMe && <span className="ml-1 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold">{t("lb.you")}</span>}
                </h2>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: lv.color + "28", color: lv.color, border: `1px solid ${lv.color}55` }}>
                    {t("lb.levelBadge", { n: lv.order })} · {lv.tier}
                  </span>
                </div>
                <div className="mt-4 font-display text-3xl font-bold text-gold">{r.xp.toLocaleString()} XP</div>
                <div className="mt-3 flex justify-center gap-4 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Icon name="flame" className="h-3.5 w-3.5 text-amber" /> {t("d.days", { n: streak })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Icon name="clock" className="h-3.5 w-3.5 text-teal" /> {t("d.minutes", { n: r.total_minutes })}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Icon name="trophy" className="h-3.5 w-3.5 text-gold" /> {r.badges_count}
                  </span>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Leaderboard Table */}
      <section className="card overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-8 text-center text-muted">{t("lb.empty")}</p>
        ) : (
          <>
          {/* Điện thoại: mỗi người một dòng, không phải kéo ngang */}
          <ul className="divide-y divide-white/5 md:hidden">
            {rows.map((r, i) => (
              <li key={i} className={`flex items-center gap-3 px-4 py-3 ${r.isMe ? "bg-gold/10" : ""}`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i === 0 ? "bg-gold text-ink" : i === 1 ? "bg-slate-200 text-stone-900" : i === 2 ? "bg-amber-600 text-white" : "bg-white/5 text-muted"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">{r.name}</span>
                    {r.isMe && <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] text-gold">{t("lb.you")}</span>}
                  </div>
                  <div className="truncate text-xs text-muted">
                    {rankForLang(r.xp, lang).title} · {t("d.days", { n: liveStreak(r) })} · {t("d.minutes", { n: r.total_minutes })}
                  </div>
                </div>
                <span className="shrink-0 text-sm font-bold text-gold tabular-nums">{r.xp.toLocaleString()} XP</span>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.03] text-xs tracking-wider text-muted uppercase">
                <tr>
                  <th className="w-16 px-4 py-3">{t("lb.colRank")}</th>
                  <th className="px-4 py-3">{t("lb.colStudent")}</th>
                  <th className="px-4 py-3">{t("lb.colLevel")}</th>
                  <th className="px-4 py-3">{t("lb.colStreak")}</th>
                  <th className="px-4 py-3">{t("lb.colTime")}</th>
                  <th className="px-4 py-3">{t("lb.colBadges")}</th>
                  <th className="px-4 py-3 text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((r, idx) => {
                  const pos = idx + 1;
                  const isMe = r.isMe;
                  const rk = rankForLang(r.xp, lang);
                  const lv = currentLevelFor(r);
                  const streak = liveStreak(r);
                  return (
                    <tr key={rows.indexOf(r)} className={isMe ? "bg-gold/10" : "hover:bg-white/[0.03]"}>
                      <td className="px-4 py-3 font-mono font-bold">
                        {pos <= 3 ? (
                          <span className={`inline-grid h-7 w-7 place-items-center rounded-full text-xs ${pos === 1 ? "bg-gold text-ink" : pos === 2 ? "bg-slate-200 text-stone-900" : "bg-amber-600 text-white"}`}>{pos}</span>
                        ) : (
                          <span className="text-muted">#{pos}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold text-gold">{r.name.slice(0, 1).toUpperCase()}</span>
                          <div>
                            <div className="font-semibold">
                              {r.name}
                              {isMe && <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] text-gold">{t("lb.you")}</span>}
                            </div>
                            <div className="text-xs text-muted">{t("lb.lessonsDone", { n: r.lessons_done })}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: lv.color + "26", color: lv.color }}>
                            {t("lb.levelBadge", { n: lv.order })}
                          </span>
                          <span className="text-xs text-cream/80">{rk.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Icon name="flame" className="h-3.5 w-3.5 text-amber" /> {t("d.days", { n: streak })}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{t("d.minutes", { n: r.total_minutes })}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-1 text-gold">
                          <Icon name="trophy" className="h-3.5 w-3.5" /> {r.badges_count}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-display text-base font-bold text-gold">{r.xp.toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
      {rows.length > 0 && <ReportButton target={{ type: "profile", id: "leaderboard" }} label={t("lb.report")} />}
    </div>
  );
}
