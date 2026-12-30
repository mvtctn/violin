import Link from "next/link";
import { ALL_LESSONS } from "@/content/curriculum";
import { ViolinSvg } from "@/components/ViolinArt";
import { QuickFeedbackButton } from "@/components/QuickFeedbackButton";
import { DailyPlanCard } from "@/components/DailyPlanCard";
import { DashboardHub } from "@/components/DashboardHub";
import { Icon } from "@/components/art/Icons";
import { dashboardInfo, type DashboardProps } from "./dashboard-info";

/** Thân trang Tổng quan, dùng chung cho web và ứng dụng điện thoại. */
export function DashboardView({ st, name, today, hist, sched, hasAnySchedule, review, lang, t }: DashboardProps) {
  const { p, rank, levels, nx, nxTitle, done, pct, goalPct, todayMin, recentBadges, greet, weekday, onboardingSteps, nextHref, showOnboarding } = dashboardInfo({ st, today, hist, hasAnySchedule, lang, t });

  return (
    <div className="min-w-0 space-y-5">
      {/* Compact Hero */}
      <section className="card relative min-w-0 overflow-hidden p-5 sm:p-6">
        <ViolinSvg className="pointer-events-none absolute -top-10 -right-6 h-64 rotate-[25deg] opacity-20 sm:opacity-45" />
        <div className="relative max-w-2xl">
          <p className="text-xs text-muted">{greet},</p>
          <h1 className="font-display text-2xl font-bold sm:text-4xl">{name}</h1>
          <p className="mt-1.5 text-sm text-cream/85">
            {t("d.rank")}: <b className="text-gold">{rank.title}</b>
            {rank.next && (
              <>
                {" "}
                · {t("d.toNext", { n: rank.to - p.xp })} <b>{rank.next}</b>
              </>
            )}
          </p>
          <div className="mt-2.5 h-2 max-w-md overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gold"
              style={{ width: `${rank.next ? ((p.xp - rank.from) / (rank.to - rank.from)) * 100 : 100}%` }}
            />
          </div>
          {nx && (
            <p className="mt-4 text-sm text-muted">
              {t("d.upNext")}: <span className="font-semibold text-cream">{nxTitle}</span>
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
            {nx ? (
              <Link href={nextHref ?? "/learn"} className="btn btn-gold">
                <Icon name={nx.kind === "lesson" ? "play" : "flag"} className="h-4 w-4" />
                {nx.kind === "lesson" ? t("d.continue") : t("d.takeTest")}
              </Link>
            ) : (
              <p className="text-sm font-semibold text-teal">{t("d.allDone")}</p>
            )}
            <QuickFeedbackButton />
          </div>
        </div>
      </section>

      {showOnboarding && (
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold">{lang === "en" ? "Your first 3 steps" : "3 bước khởi đầu"}</h2>
            <span className="text-sm text-muted tabular-nums">{onboardingSteps.filter((s) => s.ok).length}/3</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {onboardingSteps.map((s) => (
              <Link
                key={s.title}
                href={s.href}
                className={`flex items-start gap-3 rounded-2xl border p-4 transition ${s.ok ? "border-teal/40 bg-teal/10" : "border-white/10 bg-white/[0.03] hover:border-gold/40"}`}
              >
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${s.ok ? "bg-teal text-ink" : "bg-gold/20 text-gold"}`}>{s.ok ? "✓" : "→"}</span>
                <span className="min-w-0">
                  <span className="block font-semibold">{s.title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{s.desc}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <DailyPlanCard
        nextLessonHref={nextHref}
        nextLessonTitle={nxTitle}
        todayMin={todayMin}
        dailyGoalMin={p.daily_goal_min}
        goalPct={goalPct}
        sched={sched}
        weekdayLabel={weekday}
      />

      {review}

      {/* Compact 4 KPI Row */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { l: t("d.xp"), v: `${p.xp} XP`, icon: "star", color: "text-gold" },
          { l: t("d.streak"), v: t("d.days", { n: st.profile.streak }), icon: "flame", color: "text-amber", s: t("d.record", { n: p.best_streak }) },
          { l: t("d.progress"), v: `${pct}%`, icon: "book", color: "text-teal", s: t("d.lessonsOf", { a: done, b: ALL_LESSONS.length }) },
          { l: t("d.totalTime"), v: t("d.minutes", { n: p.total_minutes }), icon: "clock", color: "text-rose" },
        ].map((c) => (
          <div key={c.l} className="card flex min-w-0 items-center gap-3 overflow-hidden p-3.5 sm:p-4">
            <Icon name={c.icon} className={`h-5 w-5 shrink-0 ${c.color}`} />
            <div className="min-w-0">
              <div className="truncate font-display text-lg font-bold sm:text-2xl">{c.v}</div>
              <div className="truncate text-xs text-muted">
                {c.l}
                {c.s && <span className="hidden sm:inline"> · {c.s}</span>}
              </div>
            </div>
          </div>
        ))}
      </section>

      <DashboardHub
        userName={name}
        streak={p.streak}
        totalMinutes={p.total_minutes}
        dailyGoalMin={p.daily_goal_min}
        doneLessons={done}
        totalLessons={ALL_LESSONS.length}
        pct={pct}
        hist={hist}
        today={today}
        levels={levels.map((l) => ({
          id: l.id,
          order: l.order,
          title: l.title,
          tier: l.tier,
          color: l.color,
          completedCount: l.lessons.filter((x) => st.completed.has(x.id)).length,
          totalCount: l.lessons.length,
          passedTest: st.passedTests.has(l.id),
        }))}
        recentBadges={recentBadges}
        totalBadgesCount={st.badges.size}
      />
    </div>
  );
}
