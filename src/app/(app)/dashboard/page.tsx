import Link from "next/link";
import { requireUser, displayName } from "@/lib/auth";
import { getState, nextLesson, practiceHistory, vnToday } from "@/lib/progress";
import { sql } from "@/lib/db";
import { ALL_LESSONS } from "@/content/curriculum";
import { badgesFor, levelsFor, rankForLang } from "@/content/localize";
import { getT } from "@/i18n/server";
import { Heatmap } from "@/components/Heatmap";
import { ViolinSvg } from "@/components/ViolinArt";
import { DailyPlanCard } from "@/components/DailyPlanCard";
import { QuickFeedbackButton } from "@/components/QuickFeedbackButton";
import { ShareCardButton } from "@/components/ShareCardButton";
import { Icon } from "@/components/art/Icons";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.dashboard") };
}

export default async function Dashboard() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const st = await getState(user.id, user.email, user.name);
  const today = vnToday();
  const dow = new Date(today + "T00:00:00Z").getUTCDay();
  const [hist, sched, schedCountRows] = await Promise.all([
    practiceHistory(user.id),
    sql()<{ time: string; minutes: number; focus: string }[]>`SELECT time_of_day AS time, minutes, focus FROM schedules WHERE user_id = ${user.id} AND weekday = ${dow} ORDER BY time_of_day`,
    sql()<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM schedules WHERE user_id = ${user.id}`,
  ]);
  const hasAnySchedule = (schedCountRows[0]?.cnt ?? 0) > 0;
  const todayMin = hist.find((h) => h.d === today)?.minutes ?? 0;
  const p = st.profile;
  const rank = rankForLang(p.xp, lang);
  const levels = levelsFor(lang);
  const badges = badgesFor(lang);
  const nx = nextLesson(st);
  const nxTitle = nx?.kind === "lesson" ? levels.flatMap((l) => l.lessons).find((l) => l.id === nx.lesson.id)?.title ?? nx.lesson.title : nx?.kind === "test" ? levels.find((l) => l.id === nx.level.id)?.title ?? nx.level.title : "";
  const done = st.completed.size;
  const pct = Math.round((done / ALL_LESSONS.length) * 100);
  const goalPct = Math.min(100, Math.round((todayMin / p.daily_goal_min) * 100));
  const recent = [...st.badges.entries()].sort((a, b) => b[1].localeCompare(a[1])).slice(0, 4);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  const greet = hour < 11 ? t("d.morning") : hour < 18 ? t("d.afternoon") : t("d.evening");
  const wd = t("s.wdLong").split(",");

  return (
    <div className="space-y-6">
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <ViolinSvg className="pointer-events-none absolute -top-10 -right-6 h-80 rotate-[25deg] opacity-25 sm:opacity-60" />
        <div className="relative max-w-xl">
          <p className="text-muted">{greet},</p>
          <h1 className="font-display text-4xl font-bold">{displayName(user, p.display_name)}</h1>
          <p className="mt-2 text-cream/80">
            {t("d.rank")}: <b className="text-gold">{rank.title}</b>
            {rank.next && (
              <>
                {" "}
                · {t("d.toNext", { n: rank.to - p.xp })} <b>{rank.next}</b>
              </>
            )}
          </p>
          <div className="mt-3 h-2.5 max-w-md overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-gold to-rose" style={{ width: `${rank.next ? ((p.xp - rank.from) / (rank.to - rank.from)) * 100 : 100}%` }} />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {nx ? (
              <Link href={nx.kind === "lesson" ? `/learn/${nx.lesson.id}` : `/test/${nx.level.id}`} className="btn btn-gold">
                {nx.kind === "lesson" ? t("d.continue", { t: nxTitle }) : t("d.takeTest", { t: nxTitle })}
              </Link>
            ) : (
              <p className="text-lg text-teal">{t("d.allDone")}</p>
            )}
            <QuickFeedbackButton />
            <ShareCardButton
              title={lang === "en" ? `${p.streak}-day violin streak on Violit!` : `Chuỗi ${p.streak} ngày tập violin trên Violit!`}
              imageUrl={`/api/og/share?type=streak&days=${p.streak}&minutes=${p.total_minutes}&name=${encodeURIComponent(displayName(user, p.display_name))}`}
              downloadName={`violit-streak-${p.streak}d.png`}
            />
          </div>
        </div>
      </section>

      {(done < 1 || p.total_minutes === 0 || !hasAnySchedule) && (
        <section className="card border-gold/30 bg-gold/[0.04] p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-gold">
                {lang === "en" ? "First 3 steps to get started (10 min)" : "3 bước đầu tiên cho người mới (10 phút)"}
              </h2>
              <p className="text-xs text-muted">
                {lang === "en"
                  ? "Tune your strings, complete Lesson 1, and set a daily reminder."
                  : "Lên dây chuẩn, học xong Bài 1 và đặt lịch tập để không đứt mạch."}
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                href: "/tuner",
                ok: p.total_minutes > 0,
                title: lang === "en" ? "1. Tune 4 strings (G-D-A-E)" : "1. Lên dây chuẩn G-D-A-E",
                desc: lang === "en" ? "Open the YIN tuner and check A4 = 440 Hz." : "Mở Tuner YIN kiểm tra 4 dây trước khi kéo.",
              },
              {
                href: nx?.kind === "lesson" ? `/learn/${nx.lesson.id}` : "/learn",
                ok: done >= 1,
                title: lang === "en" ? "2. Complete Lesson 1" : "2. Hoàn thành Bài 1",
                desc: lang === "en" ? "Violin parts, posture, and bow hold." : "Làm quen đàn, tư thế đứng và cách cầm vĩ.",
              },
              {
                href: "/schedule",
                ok: hasAnySchedule,
                title: lang === "en" ? "3. Set a practice schedule" : "3. Đặt lịch tập 15 phút/ngày",
                desc: lang === "en" ? "Get email reminders 10 min before." : "Nhận email nhắc trước 10 phút tự động.",
              },
            ].map((step) => (
              <Link
                key={step.href}
                href={step.href}
                className={`flex items-start gap-3 rounded-2xl border p-4 transition ${
                  step.ok ? "border-teal/40 bg-teal/10" : "border-white/10 bg-white/[0.03] hover:border-gold/40"
                }`}
              >
                <span
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    step.ok ? "bg-teal text-ink" : "bg-gold/20 text-gold"
                  }`}
                >
                  {step.ok ? "✓" : "→"}
                </span>
                <div>
                  <div className="text-sm font-semibold text-cream">{step.title}</div>
                  <div className="mt-0.5 text-xs text-muted">{step.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { l: t("d.xp"), v: `${p.xp} XP`, icon: "star", color: "text-gold" },
          { l: t("d.streak"), v: t("d.days", { n: st.profile.streak }), icon: "flame", color: "text-amber", s: t("d.record", { n: p.best_streak }) },
          { l: t("d.progress"), v: `${pct}%`, icon: "book", color: "text-teal", s: t("d.lessonsOf", { a: done, b: ALL_LESSONS.length }) },
          { l: t("d.totalTime"), v: t("d.minutes", { n: p.total_minutes }), icon: "clock", color: "text-rose" },
        ].map((c) => (
          <div key={c.l} className="card p-5">
            <Icon name={c.icon} className={`h-6 w-6 ${c.color}`} />
            <div className="mt-2 font-display text-3xl">{c.v}</div>
            <div className="text-sm text-muted">
              {c.l}
              {c.s ? ` · ${c.s}` : ""}
            </div>
          </div>
        ))}
      </section>

      <DailyPlanCard
        nextLessonHref={nx?.kind === "lesson" ? `/learn/${nx.lesson.id}` : nx?.kind === "test" ? `/test/${nx.level.id}` : undefined}
        nextLessonTitle={nxTitle}
      />

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6">
          <h2 className="font-display text-xl">{t("d.goal")}</h2>
          <div className="mt-4 flex items-center gap-5">
            <svg viewBox="0 0 100 100" className="h-28 w-28 -rotate-90">
              <circle cx="50" cy="50" r="42" stroke="#ffffff14" strokeWidth="10" fill="none" />
              <circle cx="50" cy="50" r="42" stroke="url(#g1)" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${goalPct * 2.64} 264`} />
              <defs>
                <linearGradient id="g1">
                  <stop offset="0" stopColor="#e2b45b" />
                  <stop offset="1" stopColor="#c55d8a" />
                </linearGradient>
              </defs>
            </svg>
            <div>
              <div className="font-display text-3xl">
                {todayMin}/{p.daily_goal_min}
              </div>
              <div className="text-sm text-muted">{t("d.minPractice")}</div>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="text-sm font-semibold">
              {t("d.scheduleFor")} {wd[dow]}
            </div>
            {sched.length ? (
              sched.map((s, i) => (
                <div key={i} className="flex justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="clock" className="h-3.5 w-3.5 text-gold" /> {s.time} · {s.focus || t("d.practiceDefault")}
                  </span>
                  <span className="text-muted">{s.minutes}′</span>
                </div>
              ))
            ) : (
              <Link href="/schedule" className="text-sm text-gold hover:underline">
                {t("d.makeSchedule")}
              </Link>
            )}
          </div>
        </div>

        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl">{t("d.journal")}</h2>
            <Link href="/practice" className="text-sm text-gold hover:underline">
              {t("d.logSession")}
            </Link>
          </div>
          <Heatmap data={hist} today={today} goal={p.daily_goal_min} />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="mb-4 font-display text-xl">{t("d.levels")}</h2>
          <div className="space-y-3">
            {levels.map((l) => {
              const d = l.lessons.filter((x) => st.completed.has(x.id)).length;
              return (
                <div key={l.id} className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full text-sm font-bold" style={{ background: l.color + "33", color: l.color }}>
                    {st.passedTests.has(l.id) ? <Icon name="check" className="h-4 w-4" /> : l.order}
                  </span>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm">
                      <span>{l.title}</span>
                      <span className="text-muted">{l.tier}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${(d / l.lessons.length) * 100}%`, background: l.color }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl">{t("d.recentBadges")}</h2>
            <Link href="/awards" className="text-sm text-gold hover:underline">
              {t("d.all")}
            </Link>
          </div>
          {recent.length ? (
            <div className="grid grid-cols-2 gap-3">
              {recent.map(([id]) => {
                const b = badges.find((x) => x.id === id);
                return b ? (
                  <div key={id} className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
                      <Icon name="trophy" className="h-5 w-5" />
                    </span>
                    <span className="text-sm font-semibold">{b.title}</span>
                  </div>
                ) : null;
              })}
            </div>
          ) : (
            <p className="text-muted">{t("d.noBadges")}</p>
          )}
        </div>
      </section>
    </div>
  );
}
