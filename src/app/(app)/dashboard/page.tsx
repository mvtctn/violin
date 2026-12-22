import Link from "next/link";
import { requireUser, displayName } from "@/lib/auth";
import { getState, nextLesson, practiceHistory, vnToday } from "@/lib/progress";
import { sql } from "@/lib/db";
import { ALL_LESSONS } from "@/content/curriculum";
import { badgesFor, levelsFor, rankForLang } from "@/content/localize";
import { getT } from "@/i18n/server";
import { ViolinSvg } from "@/components/ViolinArt";
import { QuickFeedbackButton } from "@/components/QuickFeedbackButton";
import { DashboardHub } from "@/components/DashboardHub";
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
  const nxTitle =
    nx?.kind === "lesson"
      ? levels.flatMap((l) => l.lessons).find((l) => l.id === nx.lesson.id)?.title ?? nx.lesson.title
      : nx?.kind === "test"
        ? levels.find((l) => l.id === nx.level.id)?.title ?? nx.level.title
        : "";
  const done = st.completed.size;
  const pct = Math.round((done / ALL_LESSONS.length) * 100);
  const goalPct = Math.min(100, Math.round((todayMin / p.daily_goal_min) * 100));
  const recentBadges = [...st.badges.entries()]
    .sort((a, b) => b[1].localeCompare(a[1]))
    .slice(0, 6)
    .map(([id]) => badges.find((x) => x.id === id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b))
    .map((b) => ({ id: b.id, title: b.title }));

  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  const greet = hour < 11 ? t("d.morning") : hour < 18 ? t("d.afternoon") : t("d.evening");
  const wd = t("s.wdLong").split(",");
  const name = displayName(user, p.display_name);

  const onboardingSteps = [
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
  ];

  return (
    <div className="min-w-0 space-y-5">
      {/* Compact Hero */}
      <section className="card relative min-w-0 overflow-hidden p-5 sm:p-6">
        <ViolinSvg className="pointer-events-none absolute -top-10 -right-6 h-64 rotate-[25deg] opacity-20 sm:opacity-45" />
        <div className="relative max-w-2xl">
          <p className="text-xs text-muted">{greet},</p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{name}</h1>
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
              className="h-full rounded-full bg-gradient-to-r from-gold to-rose"
              style={{ width: `${rank.next ? ((p.xp - rank.from) / (rank.to - rank.from)) * 100 : 100}%` }}
            />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {nx ? (
              <Link href={nx.kind === "lesson" ? `/learn/${nx.lesson.id}` : `/test/${nx.level.id}`} className="btn btn-gold !py-2.5 text-sm">
                {nx.kind === "lesson" ? t("d.continue", { t: nxTitle }) : t("d.takeTest", { t: nxTitle })}
              </Link>
            ) : (
              <p className="text-sm font-semibold text-teal">{t("d.allDone")}</p>
            )}
            <QuickFeedbackButton />
          </div>
        </div>
      </section>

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
              <div className="truncate font-display text-xl font-bold sm:text-2xl">{c.v}</div>
              <div className="truncate text-xs text-muted">
                {c.l}
                {c.s ? ` · ${c.s}` : ""}
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Interactive Click-to-Open Feature Cards */}
      <DashboardHub
        userName={name}
        streak={p.streak}
        totalMinutes={p.total_minutes}
        todayMin={todayMin}
        dailyGoalMin={p.daily_goal_min}
        goalPct={goalPct}
        doneLessons={done}
        totalLessons={ALL_LESSONS.length}
        pct={pct}
        nextLessonHref={nx?.kind === "lesson" ? `/learn/${nx.lesson.id}` : nx?.kind === "test" ? `/test/${nx.level.id}` : undefined}
        nextLessonTitle={nxTitle}
        showOnboarding={done < 1 || p.total_minutes === 0 || !hasAnySchedule}
        onboardingSteps={onboardingSteps}
        sched={sched}
        weekdayLabel={wd[dow] ?? ""}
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
