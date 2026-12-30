"use client";
import { Icon } from "@/components/art/Icons";
import { useEffect, useRef, useState } from "react";
import { audio, click, getAudioLatency, makeBus, playSpec, referenceTone } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { toConcert } from "@/lib/audio/tuning";
import { freqToNote, noteName, noteToMidi } from "@/lib/music";
import type { MiniQ } from "@/content/curriculum";
import { useLang, useT } from "@/lib/i18n-client";
import { BowAnimation, Fingerboard, NoteBadge } from "../MusicArt";
import { Gauge } from "./Gauge";

/** `self`: người học tự đánh giá; `answers`: để máy chủ chấm lại; `recordingId`: bản thu làm bằng chứng đã tập. */
export type ScoreExtra = { self?: boolean; answers?: number[]; recordingId?: string };
type OnScore = (score: number, extra?: ScoreExtra) => void;

/* ---------------- Bài tập cao độ (micro) ---------------- */
export function PitchExercise({ notes, tolerance, title, onScore }: { notes: string[]; tolerance: number; title: string; onScore: OnScore }) {
  const t = useT();
  const lang = useLang();
  const [idx, setIdx] = useState(0);
  const [running, setRunning] = useState(false);
  const [cents, setCents] = useState<number | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [hold, setHold] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const mic = useRef<Mic | null>(null);
  const raf = useRef(0);
  const holdStart = useRef<number | null>(null);
  const idxRef = useRef(0);

  useEffect(() => () => { cancelAnimationFrame(raf.current); mic.current?.stop(); }, []);

  function advance(ok: boolean) {
    setResults((r) => {
      const next = [...r, ok];
      if (next.length >= notes.length) {
        cancelAnimationFrame(raf.current);
        mic.current?.stop();
        mic.current = null;
        setRunning(false);
        onScore(Math.round((next.filter(Boolean).length / notes.length) * 100));
      }
      return next;
    });
    idxRef.current++;
    setIdx(idxRef.current);
    holdStart.current = null;
    setHold(0);
  }

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function start() {
    setErr(null);
    try {
      const m = new Mic();
      await m.start();
      // Rời trang hoặc bấm hai lần trong lúc chờ quyền micro: đừng để micro mở mãi
      if (!alive.current || mic.current) return m.stop();
      mic.current = m;
    } catch {
      setErr(t("x.micErrSelf"));
      return;
    }
    idxRef.current = 0;
    setIdx(0);
    setResults([]);
    setRunning(true);
    const target = () => notes[idxRef.current];
    const loop = () => {
      const tgt = target();
      if (!tgt || !mic.current) return;
      const p = mic.current.read();
      if (p) {
        const f = toConcert(p.freq);
        const fn = freqToNote(f);
        setHeard(fn.note);
        const diff = (69 + 12 * Math.log2(f / 440) - noteToMidi(tgt)) * 100;
        setCents(Math.round(diff));
        if (Math.abs(diff) <= tolerance) {
          holdStart.current ??= performance.now();
          const h = (performance.now() - holdStart.current) / 600;
          setHold(Math.min(1, h));
          if (h >= 1) advance(true);
        } else {
          holdStart.current = null;
          setHold(0);
        }
      } else {
        setHeard(null);
        setCents(null);
        holdStart.current = null;
        setHold(0);
      }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  }

  const target = notes[Math.min(idx, notes.length - 1)];
  const done = results.length >= notes.length;
  return (
    <div className="space-y-4">
      <h4 className="font-display text-xl">{title}</h4>
      <div className="flex flex-wrap gap-2">
        {notes.map((n, i) => (
          <span key={i} className={`chip ${i < results.length ? (results[i] ? "!bg-teal/30" : "!bg-red-500/25") : i === idx && running ? "!bg-gold !text-ink" : ""}`}>
            {noteName(n, lang)}
          </span>
        ))}
      </div>
      <div className="grid items-center gap-4 md:grid-cols-2">
        <div className="text-center">
          <div className="text-xs tracking-widest text-muted uppercase">{t("x.playNote")}</div>
          <div className="font-display text-6xl text-gold">{noteName(target, lang)}</div>
          <NoteBadge note={target} />
          <div className="mt-3">
            <Gauge cents={cents} active={running} tolerance={tolerance} size={280} />
          </div>
          <div className="text-sm text-muted">
            {t("pa.heard")}: {heard ? `${noteName(heard, lang)} (${heard}) ${cents != null ? (cents > 0 ? "+" : "") + cents + " " + t("x.cent") : ""}` : "…"}
          </div>
          <div className="mx-auto mt-2 h-2 w-48 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-teal transition-all" style={{ width: `${hold * 100}%` }} />
          </div>
        </div>
        <Fingerboard note={target} showMap className="w-full" />
      </div>
      <div className="btn-row flex flex-wrap gap-2">
        {!running && !done && (
          <button onClick={start} className="btn btn-gold">
            <Icon name="mic" className="h-4 w-4" /> {t("x.startMic")}
          </button>
        )}
        <button onClick={() => referenceTone(target, 2)} className="btn btn-ghost">
          <Icon name="volume" className="h-4 w-4" /> {t("x.refNote")}
        </button>
        {running && (
          <button onClick={() => advance(false)} className="btn btn-ghost">
            {t("x.skip")}
          </button>
        )}
      </div>
      {err && <p className="rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
      {!running && !done && (
        <details className="text-sm text-muted">
          <summary className="cursor-pointer">{t("x.noMic")}</summary>
          <div className="mt-2 flex gap-2">
            <button className="btn btn-ghost" onClick={() => onScore(75, { self: true })}>
              {t("x.iPlayed")}
            </button>
          </div>
        </details>
      )}
    </div>
  );
}

/* ---------------- Luyện tai ---------------- */
export function EarExercise({ pool, rounds, title, onScore }: { pool: string[]; rounds: number; title: string; onScore: OnScore }) {
  const t = useT();
  const lang = useLang();
  const [round, setRound] = useState(0);
  const [target, setTarget] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const pick = () => pool[Math.floor(Math.random() * pool.length)];
  function play(n = target) {
    if (n) playSpec(`${n}:2.5`, 80);
  }
  function next() {
    const n = pick();
    setTarget(n);
    setPicked(null);
    play(n);
  }
  function answer(n: string) {
    if (picked || !target) return;
    setPicked(n);
    const ok = n === target;
    const c = correct + (ok ? 1 : 0);
    setCorrect(c);
    if (round + 1 >= rounds) setTimeout(() => onScore(Math.round((c / rounds) * 100)), 900);
  }
  return (
    <div className="space-y-4">
      <h4 className="font-display text-xl">{title}</h4>
      <p className="text-muted">{t("x.qCount", { a: Math.min(round + 1, rounds), b: rounds, c: correct })}</p>
      {!target ? (
        <button onClick={next} className="btn btn-gold">
          <Icon name="play" className="h-4 w-4" /> {t("x.startListen")}
        </button>
      ) : (
        <>
          <button onClick={() => play()} className="btn btn-ghost">
            {t("x.replay")}
          </button>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {pool.map((n) => {
              const state = picked ? (n === target ? "ok" : n === picked ? "bad" : "") : "";
              return (
                <button key={n} onClick={() => answer(n)} className={`card p-5 text-center transition hover:border-gold/40 ${state === "ok" ? "!border-teal !bg-teal/20" : state === "bad" ? "!border-red-400 !bg-red-500/20" : ""}`}>
                  <div className="font-display text-3xl">{noteName(n, lang)}</div>
                  <div className="text-sm text-muted">{n}</div>
                </button>
              );
            })}
          </div>
          {picked && round + 1 < rounds && (
            <button
              onClick={() => {
                setRound((r) => r + 1);
                next();
              }}
              className="btn btn-gold"
            >
              {t("x.nextQ")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/* ---------------- Nhịp ---------------- */
export function RhythmExercise({ bpm, beats, title, bowing, onScore }: { bpm: number; beats: number; title: string; bowing?: boolean; onScore: OnScore }) {
  const t = useT();
  const [phase, setPhase] = useState<"idle" | "count" | "play" | "done">("idle");
  const [beat, setBeat] = useState(-4);
  const [taps, setTaps] = useState<number[]>([]);
  const start = useRef(0);
  const timers = useRef<number[]>([]);
  const spb = 60 / bpm;
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  async function go() {
    const c = audio();
    setPhase("count");
    // iPhone mở tiếng mất một lúc: phải chờ đồng hồ âm thanh chạy rồi mới hẹn giờ theo nó
    await c.resume().catch(() => undefined);
    const bus = makeBus(0.8);
    const t0 = c.currentTime + 0.2;
    start.current = t0 + 4 * spb;
    for (let i = 0; i < 4 + beats; i++) click(bus, t0 + i * spb, i % 4 === 0);
    setTaps([]);
    timers.current.forEach(clearTimeout);
    timers.current = [];
    for (let i = 0; i < 4 + beats; i++) {
      timers.current.push(
        window.setTimeout(() => {
          setBeat(i - 4);
          if (i === 4) setPhase("play");
        }, (0.2 + i * spb) * 1000),
      );
    }
    timers.current.push(
      window.setTimeout(() => {
        setPhase("done");
      }, (0.2 + (4 + beats) * spb + 0.3) * 1000),
    );
  }
  function tap() {
    if (phase !== "play" && phase !== "count") return;
    // So với lúc tiếng gõ ra tới tai, không phải lúc xếp lịch
    const elapsed = audio().currentTime - getAudioLatency() - start.current;
    if (elapsed < -spb / 2) return;
    setTaps((x) => [...x, elapsed]);
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const errors = Array.from({ length: beats }, (_, i) => {
    const target = i * spb;
    let best = Infinity;
    for (const tp of taps) best = Math.min(best, Math.abs(tp - target));
    return best * 1000;
  });
  const score = Math.round((errors.reduce((s, e) => s + (e < 90 ? 1 : e < 160 ? 0.6 : 0), 0) / beats) * 100);
  const extra = Math.max(0, taps.length - beats);
  const final = Math.max(0, score - extra * 5);

  return (
    <div className="space-y-4">
      <h4 className="font-display text-xl">{title}</h4>
      <p className="text-sm text-muted">{t("x.rhythmHelp", { bpm })}</p>
      {bowing && <BowAnimation pattern={["down", "up"]} playing={phase === "play"} beat={Math.max(0, beat)} />}
      <div className="flex items-center gap-1">
        {Array.from({ length: beats }).map((_, i) => {
          const e = errors[i];
          const judged = phase === "done";
          return <span key={i} className={`h-4 flex-1 rounded transition ${i === beat && phase === "play" ? "bg-gold" : judged ? (e < 90 ? "bg-teal" : e < 160 ? "bg-amber" : "bg-red-400/60") : "bg-white/10"}`} />;
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {phase === "idle" || phase === "done" ? (
          <button onClick={go} className="btn btn-gold">
            <Icon name="play" className="h-4 w-4" /> {phase === "done" ? t("x.tryAgain") : t("c.start")}
          </button>
        ) : (
          <button type="button" onPointerDown={tap} className="touch-none grid h-28 w-28 place-items-center rounded-full bg-gradient-to-br from-gold to-amber text-xl font-bold text-ink shadow-2xl shadow-gold/40 active:scale-95">
            {phase === "count" && beat < 0 ? String(-beat) : t("x.tap")}
          </button>
        )}
        {phase === "done" && (
          <div className="flex items-center gap-4">
            <div className="font-display text-3xl text-gold">{final}%</div>
            <button onClick={() => onScore(final)} className="btn btn-ghost">
              {t("x.submit")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Trắc nghiệm ---------------- */
export function QuizExercise({ questions, onScore }: { questions: MiniQ[]; onScore: OnScore }) {
  const t = useT();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const q = questions[i];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{t("t.question", { a: i + 1, b: questions.length })}</span>
        <span>{t("x.correct", { c: correct })}</span>
      </div>
      <h4 className="font-display text-2xl">{q.q}</h4>
      {q.audio && (
        <button className="btn btn-ghost" onClick={() => playSpec(q.audio!, 80)}>
          <Icon name="volume" className="h-4 w-4" /> {t("c.listen")}
        </button>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, k) => {
          const st = picked == null ? "" : k === q.answer ? "!border-teal !bg-teal/20" : k === picked ? "!border-red-400 !bg-red-500/20" : "opacity-60";
          return (
            <button
              key={k}
              disabled={picked != null}
              onClick={() => {
                setPicked(k);
                setAnswers((a) => [...a, k]);
                if (k === q.answer) setCorrect((c) => c + 1);
              }}
              className={`card px-4 py-3 text-left transition hover:border-gold/40 ${st}`}
            >
              <b className="mr-2 text-gold">{String.fromCharCode(65 + k)}.</b>
              {o}
            </button>
          );
        })}
      </div>
      {picked != null && (
        <button
          className="btn btn-gold"
          onClick={() => {
            if (i + 1 < questions.length) {
              setI(i + 1);
              setPicked(null);
            } else onScore(Math.round((correct / questions.length) * 100), { answers });
          }}
        >
          {i + 1 < questions.length ? t("x.nextQ") : t("x.finish")}
        </button>
      )}
    </div>
  );
}
