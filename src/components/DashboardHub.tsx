"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { Heatmap } from "@/components/Heatmap";
import { DailyPlanCard } from "@/components/DailyPlanCard";
import { ShareCardButton } from "@/components/ShareCardButton";

type ModalKey = "plan" | "onboarding" | "journal" | "levels" | "badges" | "tools" | null;

export type DashboardHubProps = {
  userName: string;
  streak: number;
  totalMinutes: number;
  todayMin: number;
  dailyGoalMin: number;
  goalPct: number;
  doneLessons: number;
  totalLessons: number;
  pct: number;
  nextLessonHref?: string;
  nextLessonTitle?: string;
  showOnboarding: boolean;
  onboardingSteps: { href: string; ok: boolean; title: string; desc: string }[];
  sched: { time: string; minutes: number; focus: string }[];
  weekdayLabel: string;
  hist: { d: string; minutes: number }[];
  today: string;
  levels: { id: string; order: number; title: string; tier: string; color: string; completedCount: number; totalCount: number; passedTest: boolean }[];
  recentBadges: { id: string; title: string }[];
  totalBadgesCount: number;
};

export function DashboardHub(props: DashboardHubProps) {
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const [openModal, setOpenModal] = useState<ModalKey>(null);

  useEffect(() => {
    if (!openModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openModal]);

  const onboardingDone = props.onboardingSteps.filter((s) => s.ok).length;

  const cards: {
    key: Exclude<ModalKey, null>;
    icon: string;
    accent: string;
    title: string;
    summary: string;
    badge: string;
    show?: boolean;
  }[] = [
    {
      key: "plan",
      icon: "flame",
      accent: "text-gold bg-gold/15 border-gold/30",
      title: en ? "Today's Plan & Goal" : "Kế hoạch & Mục tiêu hôm nay",
      summary: en
        ? `${props.todayMin}/${props.dailyGoalMin} min · Guided 15-min routine & schedule`
        : `${props.todayMin}/${props.dailyGoalMin} phút · Lộ trình 15′ & lịch tập hôm nay`,
      badge: `${props.goalPct}%`,
    },
    {
      key: "onboarding",
      icon: "sparkle",
      accent: "text-teal bg-teal/15 border-teal/30",
      title: en ? "First 3 Steps (10 min)" : "3 bước khởi đầu (10 phút)",
      summary: en
        ? "Tune strings, complete Lesson 1, and set reminders"
        : "Lên dây chuẩn, học Bài 1 và đặt lịch nhắc tập",
      badge: `${onboardingDone}/3`,
      show: props.showOnboarding,
    },
    {
      key: "levels",
      icon: "map",
      accent: "text-rose bg-rose/15 border-rose/30",
      title: t("d.levels"),
      summary: en
        ? `${props.doneLessons}/${props.totalLessons} lessons across 8 levels`
        : `Đã xong ${props.doneLessons}/${props.totalLessons} bài qua 8 cấp độ`,
      badge: `${props.pct}%`,
    },
    {
      key: "journal",
      icon: "calendar",
      accent: "text-teal bg-teal/15 border-teal/30",
      title: t("d.journal"),
      summary: en
        ? `${props.totalMinutes} total minutes · Activity heatmap`
        : `Tổng ${props.totalMinutes} phút · Biểu đồ chuyên cần`,
      badge: `${props.streak}d`,
    },
    {
      key: "badges",
      icon: "trophy",
      accent: "text-gold bg-gold/15 border-gold/30",
      title: t("d.recentBadges"),
      summary: en
        ? `${props.totalBadgesCount} badges earned · Share streak card`
        : `${props.totalBadgesCount} huy hiệu đạt được · Chia sẻ ảnh`,
      badge: `${props.totalBadgesCount}`,
    },
    {
      key: "tools",
      icon: "piano",
      accent: "text-amber bg-amber/15 border-amber/30",
      title: en ? "Quick Practice Studio" : "Phòng công cụ luyện tập",
      summary: en
        ? "Tuner YIN, 4-Part Ensemble, Interactive Sheet, Hero, Live Class"
        : "Tuner YIN, Hòa tấu 4 bè, Bản nhạc, Violin Hero, Lớp Live",
      badge: "5+",
    },
  ];

  const visibleCards = cards.filter((c) => c.show !== false);

  return (
    <>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold sm:text-xl">
            {en ? "Your Learning Modules" : "Tính năng & Tiến độ học tập"}
          </h2>
          <span className="text-xs text-muted">
            {en ? "Tap any card to open" : "Nhấn vào thẻ để mở chi tiết"}
          </span>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleCards.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setOpenModal(c.key)}
              className="card group flex w-full min-w-0 items-start gap-3 overflow-hidden p-3.5 text-left transition hover:-translate-y-0.5 hover:border-gold/50 sm:gap-3.5 sm:p-4"
            >
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border ${c.accent}`}>
                <Icon name={c.icon} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-display text-base font-bold group-hover:text-gold">{c.title}</span>
                  <span className="chip shrink-0 !px-2 !py-0.5 text-[11px] tabular-nums">{c.badge}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-muted">{c.summary}</p>
                <div className="mt-2 text-[11px] font-semibold text-gold">
                  {en ? "Open →" : "Mở xem →"}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Feature Modal Overlay */}
      {openModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setOpenModal(null)}
        >
          <div
            className="card relative max-h-[88dvh] w-full max-w-3xl overflow-y-auto p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <h3 className="font-display text-xl font-bold text-gold">
                {visibleCards.find((c) => c.key === openModal)?.title}
              </h3>
              <button
                type="button"
                onClick={() => setOpenModal(null)}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-sm hover:border-gold/50 hover:text-gold"
              >
                ✕
              </button>
            </div>

            {openModal === "plan" && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0 -rotate-90">
                      <circle cx="50" cy="50" r="42" stroke="#ffffff14" strokeWidth="10" fill="none" />
                      <circle cx="50" cy="50" r="42" stroke="url(#gModal)" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={`${props.goalPct * 2.64} 264`} />
                      <defs>
                        <linearGradient id="gModal">
                          <stop offset="0" stopColor="#e2b45b" />
                          <stop offset="1" stopColor="#c55d8a" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <div>
                      <div className="font-display text-2xl font-bold">
                        {props.todayMin}/{props.dailyGoalMin}
                      </div>
                      <div className="text-xs text-muted">{t("d.minPractice")}</div>
                    </div>
                  </div>
                  <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="text-xs font-semibold text-gold">
                      {t("d.scheduleFor")} {props.weekdayLabel}
                    </div>
                    {props.sched.length ? (
                      props.sched.map((s, i) => (
                        <div key={i} className="flex justify-between rounded-lg bg-white/5 px-3 py-1.5 text-xs">
                          <span className="inline-flex items-center gap-1.5">
                            <Icon name="clock" className="h-3.5 w-3.5 text-gold" /> {s.time} · {s.focus || t("d.practiceDefault")}
                          </span>
                          <span className="text-muted">{s.minutes}′</span>
                        </div>
                      ))
                    ) : (
                      <Link href="/schedule" className="inline-block text-xs text-gold hover:underline">
                        {t("d.makeSchedule")} →
                      </Link>
                    )}
                  </div>
                </div>
                <DailyPlanCard nextLessonHref={props.nextLessonHref} nextLessonTitle={props.nextLessonTitle} />
              </div>
            )}

            {openModal === "onboarding" && (
              <div className="grid gap-3 sm:grid-cols-3">
                {props.onboardingSteps.map((step) => (
                  <Link
                    key={step.href}
                    href={step.href}
                    onClick={() => setOpenModal(null)}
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
                      <div className="text-sm font-semibold">{step.title}</div>
                      <div className="mt-0.5 text-xs text-muted">{step.desc}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {openModal === "journal" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">
                    {en ? "Practice consistency heatmap" : "Biểu đồ tần suất luyện tập hàng ngày"}
                  </span>
                  <Link href="/practice" className="font-semibold text-gold hover:underline">
                    {t("d.logSession")} →
                  </Link>
                </div>
                <Heatmap data={props.hist} today={props.today} goal={props.dailyGoalMin} />
              </div>
            )}

            {openModal === "levels" && (
              <div className="space-y-3">
                {props.levels.map((l) => (
                  <Link
                    key={l.id}
                    href="/learn"
                    onClick={() => setOpenModal(null)}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 transition hover:border-gold/40"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold" style={{ background: l.color + "33", color: l.color }}>
                      {l.passedTest ? <Icon name="check" className="h-4 w-4" /> : l.order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="truncate font-semibold">{l.title}</span>
                        <span className="shrink-0 text-xs text-muted">
                          {l.completedCount}/{l.totalCount} · {l.tier}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full" style={{ width: `${(l.completedCount / Math.max(1, l.totalCount)) * 100}%`, background: l.color }} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {openModal === "badges" && (
              <div className="space-y-4">
                {props.recentBadges.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {props.recentBadges.map((b) => (
                      <div key={b.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
                          <Icon name="trophy" className="h-5 w-5" />
                        </span>
                        <span className="text-sm font-semibold">{b.title}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted">{t("d.noBadges")}</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <ShareCardButton
                    title={en ? `${props.streak}-day violin streak on Violit!` : `Chuỗi ${props.streak} ngày tập violin trên Violit!`}
                    imageUrl={`/api/og/share?type=streak&days=${props.streak}&minutes=${props.totalMinutes}&name=${encodeURIComponent(props.userName)}`}
                    downloadName={`violit-streak-${props.streak}d.png`}
                  />
                  <Link href="/awards" className="text-sm font-semibold text-gold hover:underline">
                    {t("d.all")} →
                  </Link>
                </div>
              </div>
            )}

            {openModal === "tools" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { href: "/tuner", icon: "tuner", title: t("nav.tuner"), desc: en ? "AudioWorklet YIN 440Hz tuner" : "Lên dây chuẩn YIN 440Hz" },
                  { href: "/ensemble", icon: "piano", title: t("nav.ensemble"), desc: en ? "200+ songs 4-part play-along" : "Hòa tấu 4 bè với 200+ bản nhạc" },
                  { href: "/sheet", icon: "sheet", title: t("nav.sheet"), desc: en ? "Loop A-B, transpose & mic check" : "Lặp đoạn A-B, dịch giọng & chấm mic" },
                  { href: "/hero", icon: "sparkle", title: t("nav.hero"), desc: en ? "Rhythm game with mic or tap" : "Trò chơi nhịp điệu qua mic" },
                  { href: "/classes", icon: "users", title: t("nav.classes"), desc: en ? "Live classes & teacher feedback" : "Lớp học Live & giáo viên hướng dẫn" },
                  { href: "/practice", icon: "mic", title: t("nav.practice"), desc: en ? "Record & analyze pitch/vibrato" : "Ghi âm & phân tích cao độ" },
                ].map((tool) => (
                  <Link
                    key={tool.href}
                    href={tool.href}
                    onClick={() => setOpenModal(null)}
                    className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-gold/50"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
                      <Icon name={tool.icon} className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="font-semibold">{tool.title}</div>
                      <div className="mt-0.5 text-xs text-muted">{tool.desc}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
