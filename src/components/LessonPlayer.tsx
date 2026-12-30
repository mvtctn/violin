"use client";
import { track } from "@/lib/analytics-client";
import { PageTitle } from "@/components/PageTitle";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Lesson, Step } from "@/content/curriculum";
import { songById } from "@/content/songs";
import { songFor } from "@/content/localize";
import { api } from "@/lib/client";
import { saveTrial } from "@/lib/trial";
import { useLang, useT } from "@/lib/i18n-client";
import { ViolinParts } from "./ViolinArt";
import { BowAnimation, BowHoldArt, NoteValues, PostureArt } from "./MusicArt";
import { ListenBlock } from "./audio/ListenBlock";
import { PlayAlong } from "./audio/PlayAlong";
import { EarExercise, PitchExercise, QuizExercise, RhythmExercise, type ScoreExtra } from "./audio/Exercises";
import { Recorder } from "./audio/Recorder";
import { Icon, IconTile } from "./art/Icons";
import { TechniqueAnim, type DemoId } from "./art/TechniqueAnim";

function BowDemo({ pattern, caption }: { pattern: ("down" | "up")[]; caption: string }) {
  const t = useT();
  const [beat, setBeat] = useState(0);
  const [playing, setPlaying] = useState(false);
  function run() {
    setPlaying(true);
    let b = 0;
    const id = setInterval(() => {
      b++;
      setBeat(b);
      if (b >= pattern.length * 2) {
        clearInterval(id);
        setPlaying(false);
      }
    }, 1000);
  }
  return (
    <div className="card p-5">
      <BowAnimation pattern={pattern} playing={playing} beat={beat} />
      <div className="flex items-center justify-between">
        <p className="text-muted">{caption}</p>
        <button onClick={run} disabled={playing} className="btn btn-gold">
          {t("l.animate")}
        </button>
      </div>
    </div>
  );
}

function StepView({ step, guestMode = false }: { step: Step; guestMode?: boolean }) {
  const t = useT();
  const lang = useLang();
  switch (step.kind) {
    case "text":
      return (
        <div className="card p-6">
          <h3 className="font-display text-2xl text-gold">{step.title}</h3>
          {step.body.map((p, i) => (
            <p key={i} className="mt-3 leading-relaxed text-cream/90">
              {p}
            </p>
          ))}
        </div>
      );
    case "tip":
      return (
        <div className="flex gap-3 rounded-2xl border border-teal/30 bg-teal/10 p-4">
          <Icon name="bulb" className="h-6 w-6 shrink-0 text-teal" />
          <p className="text-cream/90">{step.text}</p>
        </div>
      );
    case "anim":
      return (
        <div className="card p-4 sm:p-5">
          <TechniqueAnim tech={step.demo} />
        </div>
      );
    case "violin-parts":
      return (
        <div className="card p-5">
          <ViolinParts />
        </div>
      );
    case "posture":
      return (
        <div className="card p-5">
          <PostureArt />
        </div>
      );
    case "bow-hold":
      return (
        <div className="card p-5">
          <BowHoldArt />
        </div>
      );
    case "bow-anim":
      return <BowDemo pattern={step.pattern} caption={step.caption} />;
    case "listen":
      return <ListenBlock {...step} />;
    case "note-values":
      return <NoteValues />;
    case "tuner-link":
      return (
        <Link href={guestMode ? "/len-day-violin" : "/tuner"} className="card flex items-center gap-4 p-5 transition hover:border-gold/40">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gold/20 text-gold">
            <Icon name="tuner" className="h-7 w-7" />
          </span>
          <div>
            <div className="font-display text-xl">{t("l.openTuner")}</div>
            <div className="text-sm text-muted">{t("l.openTunerDesc")}</div>
          </div>
          <span className="ml-auto text-gold">→</span>
        </Link>
      );
    case "song-preview": {
      const s = songById(step.songId);
      return s ? <PlayAlong song={songFor(s, lang)} /> : null;
    }
  }
}

/** Xem lại động tác ngay trong lúc làm bài tập; chỉ dựng cảnh 3D khi mở. */
function DemoReplay({ demo }: { demo: DemoId }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-5">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn btn-ghost">
        {!open && <Icon name="play" className="h-4 w-4" />} {t(open ? "l.hideDemo" : "l.showDemo")}
      </button>
      {open && (
        <div className="mt-4">
          <TechniqueAnim tech={demo} />
        </div>
      )}
    </div>
  );
}

/** Điểm đạt, giống mức máy chủ chấm. */
const PASS = 60;

export function LessonPlayer({ lesson, levelTitle, levelColor, nextHref, nextLabel, alreadyDone, guestMode = false }: { lesson: Lesson; levelTitle: string; levelColor: string; nextHref: string | null; nextLabel: string; alreadyDone: boolean; guestMode?: boolean }) {
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const total = lesson.steps.length + 1;
  const [i, setI] = useState(0);
  const [result, setResult] = useState<{ passed: boolean; xp: number; score: number; self?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const onExercise = i === lesson.steps.length;

  async function submit(score: number, extra: ScoreExtra = {}) {
    if (guestMode) {
      const passed = score >= PASS;
      track("trial_lesson_complete", { passed });
      if (passed && extra.answers) saveTrial({ lessonId: lesson.id, answers: extra.answers, at: Date.now() });
      setResult({ passed, xp: passed ? 25 : 0, score, self: extra.self });
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      const r = await api<{ passed: boolean; xp: number; score: number; self: boolean }>("/api/progress/lesson", "POST", { lessonId: lesson.id, score, ...extra });
      setResult(r);
      router.refresh();
    } catch (e) {
      setErr(t(e instanceof Error && e.message === "recording_too_short" ? "l.recTooShort" : "c.errSave"));
    } finally {
      setSaving(false);
    }
  }

  const ex = lesson.exercise;
  const demo = lesson.steps.find((s) => s.kind === "anim")?.demo;
  // Trang học thử đã có tiêu đề chính riêng
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link data-web-only href={guestMode ? "/giao-trinh" : "/learn"} className="inline-flex min-h-10 items-center text-muted hover:text-cream">
          {t("l.path")}
        </Link>
        <span className="chip" style={{ background: levelColor + "30" }}>
          {levelTitle}
        </span>
        {alreadyDone && <span className="chip !bg-teal/25">{t("l.completed")}</span>}
      </div>
      <div className="mb-5 flex items-center gap-3.5">
        <IconTile emoji={lesson.icon} color={levelColor} />
        <div className="min-w-0 flex-1">
          <PageTitle as={guestMode ? "h2" : "h1"} className="font-display text-3xl font-bold sm:text-4xl">{lesson.title}</PageTitle>
          <p className="text-sm text-muted sm:text-base">
            {lesson.summary} · {t("l.minutes", { n: lesson.minutes })}
          </p>
        </div>
      </div>

      {/* Thanh tiến trình các bước */}
      <div className="mb-6 flex gap-1.5">
        {Array.from({ length: total }).map((_, k) => (
          <button key={k} onClick={() => setI(k)} className="h-2 flex-1 rounded-full bg-white/10 transition" style={k <= i ? { background: levelColor } : undefined} aria-label={t("l.step", { n: k + 1 })} />
        ))}
      </div>

      <div key={i} className="animate-fade-up space-y-4">
        {onExercise ? (
          <div className="card p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold tracking-widest text-gold uppercase">
              <Icon name="target" className="h-4 w-4" /> {t("l.exercise")}
            </div>
            {demo && !result && !saving && ex.type !== "quiz" && <DemoReplay demo={demo} />}
            {result ? (
              <div className="animate-pop py-6 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold/20 text-gold">
                  <Icon name={result.passed ? "sparkle" : "target"} className="h-8 w-8" />
                </div>
                <h3 className="mt-3 font-display text-3xl">{result.passed ? t(result.self ? "l.practisedTitle" : "l.doneTitle") : t("l.almostTitle")}</h3>
                <p className="mt-2 text-muted">
                  {result.self && result.passed ? t("l.practisedXp", { xp: result.xp }) : t("l.score", { s: result.score, xp: result.xp })}
                  {result.passed ? "" : t("l.needPass")}
                </p>
                {result.self && result.passed && ex.type !== "record" && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{t("l.practisedHint")}</p>}
                <div className="btn-row mt-6 flex flex-wrap justify-center gap-3">
                  <button onClick={() => setResult(null)} className="btn btn-ghost">
                    {t("c.retry")}
                  </button>
                  {result.passed && guestMode && (
                    <Link href="/login" className="btn btn-gold">
                      {lang === "en" ? "Sign up free to keep this result and open Lesson 2 →" : "Đăng ký miễn phí để giữ kết quả và mở Bài 2 →"}
                    </Link>
                  )}
                  {result.passed && !guestMode && nextHref && (
                    <Link href={nextHref} className="btn btn-gold">
                      {nextLabel} →
                    </Link>
                  )}
                  {result.passed && !guestMode && !nextHref && (
                    <Link href="/learn" className="btn btn-gold">
                      {t("l.backPath")}
                    </Link>
                  )}
                </div>
              </div>
            ) : saving ? (
              <p className="py-10 text-center text-muted">{t("l.saving")}</p>
            ) : ex.type === "quiz" ? (
              <QuizExercise questions={ex.questions} onScore={submit} />
            ) : ex.type === "pitch" ? (
              <PitchExercise {...ex} onScore={submit} />
            ) : ex.type === "ear" ? (
              <EarExercise {...ex} onScore={submit} />
            ) : ex.type === "rhythm" ? (
              <RhythmExercise {...ex} onScore={submit} />
            ) : ex.type === "play-along" ? (
              <PlayAlong song={songFor(songById(ex.songId)!, lang)} onScore={submit} compact />
            ) : (
              <div className="space-y-3">
                <p className="text-lg">{ex.prompt}</p>
                <Recorder lessonId={lesson.id} songId={ex.songId} defaultTitle={lesson.title} onSaved={(id) => submit(100, { self: true, recordingId: id })} />
              </div>
            )}
            {err && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
          </div>
        ) : (
          <StepView step={lesson.steps[i]} guestMode={guestMode} />
        )}
      </div>

      <div className="btn-row mt-6 flex justify-between gap-2">
        <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="btn btn-ghost">
          {t("c.back")}
        </button>
        {!onExercise && (
          <button onClick={() => setI(i + 1)} className="btn btn-gold">
            {i + 1 === lesson.steps.length ? t("l.goExercise") : t("c.next")}
          </button>
        )}
      </div>
    </div>
  );
}
