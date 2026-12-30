import Link from "next/link";
import { QuickFeedbackButton } from "@/components/QuickFeedbackButton";
import { SaveLink } from "@/components/SaveLink";
import { useDailyPlan } from "@/components/DailyPlanCard";
import { dashboardInfo, type DashboardProps } from "@/components/pages/dashboard-info";
import { ALL_LESSONS } from "@/content/curriculum";
import { Group, Row } from "../ui/List";

/** Tổng quan: bài kế tiếp ở đầu, bài tập hôm nay, một dòng tiến độ, rồi các mục còn lại dạng danh sách. */
export function DashboardScreen(props: DashboardProps) {
  const { st, name, sched, review, lang, t } = props;
  const en = lang === "en";
  const { p, rank, nx, nxTitle, done, pct, todayMin, greet, weekday, onboardingSteps, nextHref, showOnboarding } = dashboardInfo(props);
  const { plan, running, stepIdx, clock, toggle } = useDailyPlan(nextHref, nxTitle);
  const left = Math.max(0, p.daily_goal_min - todayMin);
  return (
    <div>
      <p className="text-sm text-muted">
        {greet}, {name}
      </p>
      <section className="mt-8">
        {nx ? (
          <>
            <p className="text-sm text-muted">{t("d.upNext")}</p>
            <h2 className="font-display text-2xl">{nxTitle}</h2>
            {nx.kind === "lesson" && <p className="mt-1 text-sm text-muted">{t("l.minutes", { n: nx.lesson.minutes })}</p>}
            <div className="mt-4 flex">
              <Link href={nextHref ?? "/learn"} className="btn btn-gold">
                {nx.kind === "lesson" ? t("d.continue") : t("d.takeTest")}
              </Link>
            </div>
          </>
        ) : (
          <p className="text-teal">{t("d.allDone")}</p>
        )}
      </section>

      <Group
        title={t("dp.title")}
        action={
          <button type="button" onClick={toggle} className="min-h-12 px-1 text-base font-semibold text-cream tabular-nums">
            {running ? clock : t("dp.start")}
          </button>
        }
      >
        {plan.map((x, i) => (
          <Row key={x.href} href={x.href} label={x.label} tone={running && i === stepIdx ? "gold" : "normal"} value={t("d.minutes", { n: x.mins })} />
        ))}
      </Group>

      <section className="mt-6">
        <div className="bg-cream/10" style={{ height: 3 }}>
          <div className="bg-gold" style={{ height: 3, width: `${Math.max(1, pct)}%` }} />
        </div>
        <p className="mt-2.5 text-sm text-muted">
          {t("d.lessonsOf", { a: done, b: ALL_LESSONS.length })}. {en ? "Streak" : "Chuỗi"} {t("d.days", { n: p.streak })}, {left > 0 ? (en ? `${left} min left today` : `còn ${left} phút hôm nay`) : en ? "today's goal reached" : "đã đạt mục tiêu hôm nay"}
        </p>
      </section>

      <Group title={`${t("d.scheduleFor").replace(/:$/, "")}, ${weekday}`}>
        {sched.length ? sched.map((s, i) => <Row key={i} href="/schedule" label={s.focus || t("d.practiceDefault")} value={`${s.time}, ${t("d.minutes", { n: s.minutes })}`} />) : <Row href="/schedule" label={t("d.makeSchedule").replace(/^\+ /, "")} />}
      </Group>

      {showOnboarding && (
        <Group title={en ? "Your first 3 steps" : "3 bước khởi đầu"}>
          {onboardingSteps.map((s) => (
            <Row key={s.title} href={s.href} label={s.title.replace(/^\d\. /, "")} sub={s.desc} value={s.ok ? (en ? "Done" : "Xong") : undefined} />
          ))}
        </Group>
      )}

      {review && <div className="mt-7">{review}</div>}

      <Group title={en ? "Your progress" : "Tiến độ của bạn"}>
        <Row href="/awards" label={t("d.rank")} value={`${rank.title}, ${p.xp} XP`} />
        <Row href="/awards" label={en ? "Badges" : "Huy hiệu"} value={st.badges.size} />
        <Row href="/schedule" label={t("d.journal")} value={t("d.minutes", { n: p.total_minutes })} />
        <Row href="/leaderboard" label={en ? "Leaderboard" : "Vinh danh"} />
      </Group>
      <div className="mt-6 flex flex-wrap gap-3">
        <QuickFeedbackButton />
        <SaveLink href={`/api/og/share?type=streak&days=${p.streak}&minutes=${p.total_minutes}&name=${encodeURIComponent(name)}`} name={`violit-streak-${p.streak}d.png`} className="btn btn-ghost">
          {en ? "Save streak card" : "Lưu ảnh thành tích"}
        </SaveLink>
      </div>
    </div>
  );
}
