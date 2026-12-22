import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { BoundedTtlCache, cached } from "@/lib/cache";
import { vnToday } from "@/lib/progress";
import { levelsFor, rankForLang } from "@/content/localize";
import { getT } from "@/i18n/server";
import { Icon } from "@/components/art/Icons";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.leaderboard") };
}

type Row = {
  user_id: string;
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

type LeaderboardSnapshot = { rows: Row[]; total_users: number };
const gLb = globalThis as unknown as { __violinLbCache?: BoundedTtlCache<LeaderboardSnapshot> };
function lbCache() {
  if (!gLb.__violinLbCache) gLb.__violinLbCache = new BoundedTtlCache<LeaderboardSnapshot>(2, 60_000);
  return gLb.__violinLbCache;
}

export default async function LeaderboardPage() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const levels = levelsFor(lang);
  const today = vnToday();

  const { rows, total_users } = await cached(lbCache(), "top50", async () => {
    const [topRows, countRows] = await Promise.all([
      sql()<Row[]>`
        SELECT
          p.user_id,
          CASE
            WHEN p.show_on_leaderboard AND NOT p.is_minor THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
            ELSE 'Violinist #' || substr(p.user_id, 1, 4)
          END AS name,
          p.xp,
          p.streak,
          p.best_streak,
          p.total_minutes,
          to_char(p.last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
          COALESCE((SELECT count(*)::int FROM lesson_progress lp WHERE lp.user_id = p.user_id AND lp.status = 'completed'), 0) AS lessons_done,
          COALESCE((SELECT count(*)::int FROM achievements a WHERE a.user_id = p.user_id), 0) AS badges_count,
          COALESCE((
            SELECT max(NULLIF(regexp_replace(ta.level_id, '[^0-9]', '', 'g'), '')::int)
            FROM test_attempts ta
            WHERE ta.user_id = p.user_id AND ta.passed = true
          ), 0) AS max_passed_order
        FROM profiles p
        WHERE p.user_id <> '__deleted_user__' AND NOT p.is_minor
        ORDER BY p.xp DESC, p.streak DESC, p.total_minutes DESC, p.created_at ASC
        LIMIT 50
      `,
      sql()<{ total_users: number }[]>`SELECT count(*)::int AS total_users FROM profiles WHERE user_id <> '__deleted_user__' AND NOT is_minor`,
    ]);
    return { rows: topRows, total_users: countRows[0]?.total_users ?? 0 };
  });

  const myIndex = rows.findIndex((r) => r.user_id === user.id);
  let me = myIndex >= 0 ? rows[myIndex] : null;
  let myPos = myIndex >= 0 ? myIndex + 1 : null;
  if (!me) {
    const [myRow] = await sql()<Row[]>`
      SELECT
        p.user_id,
        CASE
          WHEN p.show_on_leaderboard AND NOT p.is_minor THEN COALESCE(NULLIF(trim(p.display_name), ''), 'Violinist #' || substr(p.user_id, 1, 4))
          ELSE 'Violinist #' || substr(p.user_id, 1, 4)
        END AS name,
        p.xp,
        p.streak,
        p.best_streak,
        p.total_minutes,
        to_char(p.last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
        0 AS lessons_done,
        0 AS badges_count,
        0 AS max_passed_order
      FROM profiles p
      WHERE p.user_id = ${user.id} AND p.user_id <> '__deleted_user__' AND NOT p.is_minor
    `;
    if (myRow) {
      const [rankRow] = await sql()<{ pos: number }[]>`
        SELECT (count(*)::int + 1) AS pos
        FROM profiles
        WHERE user_id <> '__deleted_user__' AND NOT is_minor AND xp > ${myRow.xp}
      `;
      me = myRow;
      myPos = rankRow?.pos ?? null;
    }
  }

  const liveStreak = (r: Row) => (r.last_practice_date && (Date.parse(today) - Date.parse(r.last_practice_date)) / 86400000 <= 1 ? r.streak : 0);
  const currentLevelFor = (r: Row) => {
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
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">
            {t("lb.title1")} <span className="text-gradient">{t("lb.title2")}</span>
          </h1>
          <p className="mt-2 max-w-2xl text-muted">{t("lb.intro")}</p>
          <p className="mt-1.5 text-xs text-muted">
            {t("lb.privacy")}{" "}
            <Link href="/profile" className="text-gold underline hover:text-amber">
              {t("lb.privacyLink")}
            </Link>
          </p>
        </div>
        <Link href="/practice" className="btn btn-gold">
          {t("nav.practice")} →
        </Link>
      </div>

      {/* Your Standing Banner */}
      {me && myPos && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-gold/35 bg-gradient-to-r from-gold/12 via-rose/10 to-transparent p-5">
          <div className="flex items-center gap-4">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gold font-display text-xl font-bold text-ink">#{myPos}</div>
            <div>
              <div className="text-xs font-semibold tracking-wider text-gold uppercase">{t("lb.yourRank")}</div>
              <div className="font-display text-xl font-bold">
                {t("lb.rankPos", { n: myPos })} <span className="text-sm font-normal text-muted">· {t("lb.ofTotal", { n: total_users })}</span>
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
        <section className="grid gap-4 pt-2 md:grid-cols-3">
          {podiumOrder.map((r) => {
            const pos = rows.indexOf(r) + 1;
            const st = podiumStyle(pos);
            const rk = rankForLang(r.xp, lang);
            const lv = currentLevelFor(r);
            const streak = liveStreak(r);
            const isMe = r.user_id === user.id;
            return (
              <div key={r.user_id} className={`card relative overflow-hidden p-6 text-center transition hover:-translate-y-1 ${st.ring} ${st.scale}`}>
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
          <div className="overflow-x-auto">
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
                  const isMe = r.user_id === user.id;
                  const rk = rankForLang(r.xp, lang);
                  const lv = currentLevelFor(r);
                  const streak = liveStreak(r);
                  return (
                    <tr key={r.user_id} className={isMe ? "bg-gold/10" : "hover:bg-white/[0.03]"}>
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
        )}
      </section>
    </div>
  );
}
