"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang, useT } from "@/lib/i18n-client";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { Icon } from "@/components/art/Icons";
import { Heatmap } from "@/components/Heatmap";
import { ShareCardButton } from "@/components/ShareCardButton";

type ModalKey = "journal" | "levels" | "badges" | "tools" | null;

export type DashboardHubProps = {
  userName: string;
  streak: number;
  totalMinutes: number;
  dailyGoalMin: number;
  doneLessons: number;
  totalLessons: number;
  pct: number;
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

  const cards: {
    key: Exclude<ModalKey, null>;
    icon: string;
    accent: string;
    title: string;
    summary: string;
    badge: string;
  }[] = [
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
      title: en ? "Practice tools" : "Công cụ luyện tập",
      summary: en
        ? "Tuner, play-along, sheet music, rhythm game, live class"
        : "Lên dây, hòa tấu, bản nhạc, trò chơi nhịp, lớp trực tuyến",
      badge: "6",
    },
  ];

  return (
    <>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold sm:text-xl">
            {en ? "Your progress" : "Tiến độ của bạn"}
          </h2>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          {cards.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setOpenModal(c.key)}
              className="card group flex w-full min-w-0 items-center gap-3 overflow-hidden p-3.5 text-left transition hover:-translate-y-0.5 hover:border-gold/50 sm:gap-3.5 sm:p-4"
            >
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl border ${c.accent}`}>
                <Icon name={c.icon} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-display text-base font-bold group-hover:text-gold">{c.title}</span>
                  <span className="chip shrink-0 !px-2 !py-0.5 text-xs tabular-nums">{c.badge}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{c.summary}</p>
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
              <h3 className="font-display text-lg font-bold">
                {cards.find((c) => c.key === openModal)?.title}
              </h3>
              <button
                type="button"
                onClick={() => setOpenModal(null)}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-sm hover:border-gold/50 hover:text-gold"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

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
                  { href: "/tuner", icon: "tuner", title: t("nav.tuner"), desc: en ? "Tune all four strings with the mic" : "Lên dây đàn bằng micro" },
                  { href: "/ensemble", icon: "piano", title: t("nav.ensemble"), desc: en ? "Play along in 4 parts with the whole library" : "Hòa tấu 4 bè với toàn bộ kho nhạc" },
                  { href: "/sheet", icon: "sheet", title: t("nav.sheet"), desc: en ? "Loop A-B, transpose & mic check" : "Lặp đoạn A-B, dịch giọng & chấm mic" },
                  { href: "/hero", icon: "sparkle", title: t("nav.hero"), desc: en ? "Rhythm game with mic or tap" : "Trò chơi nhịp điệu qua mic" },
                  { href: "/classes", icon: "users", title: t("nav.classes"), desc: en ? "Live classes & teacher feedback" : "Lớp học Live & giáo viên hướng dẫn" },
                  { href: "/practice", icon: "mic", title: t("nav.practice"), desc: en ? "Record & analyze pitch/vibrato" : "Ghi âm & phân tích cao độ" },
                ].filter((tool) => CLASSES_OPEN || tool.href !== "/classes").map((tool) => (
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
