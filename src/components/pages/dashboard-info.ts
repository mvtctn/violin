import type { ReactNode } from "react";
import type { LearnerState } from "@/lib/progress";
import { nextLesson } from "@/lib/unlock";
import { ALL_LESSONS } from "@/content/curriculum";
import { badgesFor, levelsFor, rankForLang } from "@/content/localize";
import type { Lang, TFn } from "@/i18n/dict";

export type DashboardProps = {
  st: LearnerState;
  name: string;
  today: string;
  hist: { d: string; minutes: number }[];
  /** Lịch tập của hôm nay */
  sched: { time: string; minutes: number; focus: string }[];
  hasAnySchedule: boolean;
  /** Thẻ gợi ý ôn điểm yếu */
  review: ReactNode;
  lang: Lang;
  t: TFn;
};

/** Số liệu của trang Tổng quan. Web và ứng dụng điện thoại dùng chung, mỗi bên tự vẽ. */
export function dashboardInfo({ st, today, hist, hasAnySchedule, lang, t }: Omit<DashboardProps, "review" | "name" | "sched">) {
  const dow = new Date(today + "T00:00:00Z").getUTCDay();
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

  const onboardingSteps = [
    {
      href: "/tuner",
      ok: p.total_minutes > 0,
      title: lang === "en" ? "1. Tune 4 strings (G-D-A-E)" : "1. Lên dây chuẩn G-D-A-E",
      desc: lang === "en" ? "Check all four strings before you play." : "Kiểm tra cả bốn dây trước khi kéo.",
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

  const nextHref = nx?.kind === "lesson" ? `/learn/${nx.lesson.id}` : nx?.kind === "test" ? `/test/${nx.level.id}` : undefined;
  const showOnboarding = onboardingSteps.some((s) => !s.ok);
  return { p, rank, levels, nx, nxTitle, done, pct, goalPct, todayMin, recentBadges, greet, weekday: wd[dow] ?? "", onboardingSteps, nextHref, showOnboarding };
}
