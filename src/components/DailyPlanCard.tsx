"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

export type DailyPlanProps = {
  nextLessonHref?: string;
  nextLessonTitle?: string;
  todayMin: number;
  dailyGoalMin: number;
  goalPct: number;
  sched: { time: string; minutes: number; focus: string }[];
  weekdayLabel: string;
};

/** Bài tập hôm nay, mục tiêu và lịch tập, hiện thẳng trên trang Tổng quan. */
export function DailyPlanCard({ nextLessonHref, nextLessonTitle, todayMin, dailyGoalMin, goalPct, sched, weekdayLabel }: DailyPlanProps) {
  const t = useT();
  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [secsLeft, setSecsLeft] = useState(0);

  const plan = [
    { label: t("dp.tune"), mins: 2, href: "/tuner" },
    { label: t("dp.warmup"), mins: 3, href: "/intonation" },
    { label: nextLessonTitle ? t("dp.lesson", { t: nextLessonTitle }) : t("dp.repertoire"), mins: 7, href: nextLessonHref ?? "/ensemble" },
    { label: t("dp.review"), mins: 3, href: "/hero" },
  ];

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecsLeft((s) => {
        if (s > 1) return s - 1;
        if (stepIdx < plan.length - 1) {
          setStepIdx((i) => i + 1);
          return plan[stepIdx + 1].mins * 60;
        }
        setRunning(false);
        return 0;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, stepIdx]);

  function toggle() {
    if (!running) {
      setStepIdx(0);
      setSecsLeft(plan[0].mins * 60);
    }
    setRunning(!running);
  }

  return (
    <section className="card grid gap-6 p-5 sm:p-6 md:grid-cols-[1fr_240px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-gold sm:text-2xl">{t("dp.title")}</h2>
            <p className="text-sm text-muted">{t("dp.subtitle")}</p>
          </div>
          <button type="button" className="btn btn-ghost !py-2 text-sm tabular-nums" onClick={toggle}>
            <Icon name="clock" className="h-4 w-4" />
            {running ? `${String(Math.floor(secsLeft / 60)).padStart(2, "0")}:${String(secsLeft % 60).padStart(2, "0")}` : t("dp.start")}
          </button>
        </div>
        <ol className="space-y-2">
          {plan.map((item, i) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3 py-2 transition hover:border-gold/40 ${
                  running && i === stepIdx ? "border-gold/50 bg-gold/10" : "border-white/10 bg-white/[0.02]"
                }`}
              >
                <span className="min-w-0 font-medium">
                  {i + 1}. {item.label}
                </span>
                <span className="shrink-0 text-sm text-muted">{t("d.minutes", { n: item.mins })}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-4 border-t border-white/10 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
        <div>
          <div className="text-sm text-muted">{t("dp.goal")}</div>
          <div className="mt-1 font-display text-3xl font-bold tabular-nums">
            {todayMin}/{dailyGoalMin}
          </div>
          <div className="text-sm text-muted">{t("d.minPractice")}</div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-gold to-rose" style={{ width: `${goalPct}%` }} />
          </div>
        </div>
        <div>
          <div className="text-sm text-muted">
            {t("d.scheduleFor")} {weekdayLabel}
          </div>
          {sched.length ? (
            <ul className="mt-2 space-y-1.5">
              {sched.map((s, i) => (
                <li key={i} className="flex justify-between gap-2 rounded-lg bg-white/5 px-3 py-1.5 text-sm">
                  <span className="min-w-0 truncate">
                    {s.time} · {s.focus || t("d.practiceDefault")}
                  </span>
                  <span className="shrink-0 text-muted">{s.minutes}′</span>
                </li>
              ))}
            </ul>
          ) : (
            <Link href="/schedule" className="mt-1 inline-flex min-h-10 items-center text-sm text-gold hover:underline">
              {t("d.makeSchedule")} →
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
