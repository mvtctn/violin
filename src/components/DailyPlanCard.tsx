"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

type SkillItem = { skill_key: string; accuracy: number; attempts: number; next_review_date: string };

const AXES = [
  { key: "pitch", labelKey: "ai.pitch" },
  { key: "rhythm", labelKey: "ai.rhythm" },
  { key: "bowing", labelKey: "dp.bowing" },
  { key: "strings", labelKey: "dp.strings" },
  { key: "vibrato", labelKey: "ai.vibrato" },
] as const;

export function DailyPlanCard({ nextLessonHref, nextLessonTitle }: { nextLessonHref?: string; nextLessonTitle?: string }) {
  const t = useT();
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [secsLeft, setSecsLeft] = useState(180);

  useEffect(() => {
    fetch("/api/skills")
      .then((r) => r.json())
      .then((d: { items?: SkillItem[] }) => setSkills(d.items ?? []))
      .catch(() => undefined);
  }, []);

  const plan = [
    { label: t("dp.warmup"), mins: 3, href: "/intonation" },
    { label: t("dp.weakSkill"), mins: 4, href: "/tuner" },
    { label: nextLessonTitle ? t("dp.lesson", { t: nextLessonTitle }) : t("dp.repertoire"), mins: 5, href: nextLessonHref ?? "/ensemble" },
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

  const valFor = (key: string) => {
    const hit = skills.find((s) => s.skill_key === key);
    return hit ? Math.max(15, Math.min(100, hit.accuracy)) : 52;
  };

  // Radar SVG
  const cx = 75;
  const cy = 75;
  const R = 50;
  const pts = AXES.map((a, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
    const v = valFor(a.key) / 100;
    return {
      x: cx + Math.cos(ang) * R * v,
      y: cy + Math.sin(ang) * R * v,
      lx: cx + Math.cos(ang) * (R + 16),
      ly: cy + Math.sin(ang) * (R + 16),
      label: t(a.labelKey),
    };
  });

  return (
    <div className="card grid gap-6 p-6 md:grid-cols-[1fr_180px]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl text-gold">{t("dp.title")}</h2>
            <p className="text-xs text-muted">{t("dp.subtitle")}</p>
          </div>
          <button
            type="button"
            className={`btn !py-2 text-xs ${running ? "btn-ghost" : "btn-gold"}`}
            onClick={() => {
              if (running) {
                setRunning(false);
              } else {
                setStepIdx(0);
                setSecsLeft(plan[0].mins * 60);
                setRunning(true);
              }
            }}
          >
            <Icon name="clock" className="h-3.5 w-3.5" />
            {running
              ? `${String(Math.floor(secsLeft / 60)).padStart(2, "0")}:${String(secsLeft % 60).padStart(2, "0")}`
              : t("dp.start")}
          </button>
        </div>

        <ol className="space-y-2 text-sm">
          {plan.map((item, i) => (
            <li
              key={item.label}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition ${
                running && i === stepIdx ? "border-gold/50 bg-gold/10" : "border-white/5 bg-white/[0.02]"
              }`}
            >
              <Link href={item.href} className="truncate font-medium hover:text-gold">
                {i + 1}. {item.label}
              </Link>
              <span className="shrink-0 text-xs text-muted">{item.mins}m</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Skill Radar SVG */}
      <div className="flex flex-col items-center justify-center">
        <svg viewBox="0 0 150 150" className="h-36 w-36">
          {[0.33, 0.66, 1].map((r) => (
            <polygon
              key={r}
              fill="none"
              stroke="#ffffff18"
              points={AXES.map((_, i) => {
                const ang = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
                return `${cx + Math.cos(ang) * R * r},${cy + Math.sin(ang) * R * r}`;
              }).join(" ")}
            />
          ))}
          <polygon fill="#e2b45b33" stroke="#e2b45b" strokeWidth="1.5" points={pts.map((p) => `${p.x},${p.y}`).join(" ")} />
          {pts.map((p) => (
            <text key={p.label} x={p.lx} y={p.ly} textAnchor="middle" dominantBaseline="middle" fill="#b7aa9f" fontSize="8">
              {p.label}
            </text>
          ))}
        </svg>
        <span className="text-[11px] text-muted">{t("dp.radar")}</span>
      </div>
    </div>
  );
}
