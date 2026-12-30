"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Ensemble } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { getMicDelay, toConcert } from "@/lib/audio/tuning";
import { fingeringFor, freqToNote, noteName, STRINGS, stringLabel } from "@/lib/music";
import { api } from "@/lib/client";
import { useOpenSong } from "@/lib/song-client";
import type { Song, SongInfo } from "@/content/songs";
import { useWakeLock } from "@/lib/use-wake-lock";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

type HitKind = "perfect" | "good" | "miss";
type NoteState = {
  t: number;
  dur: number;
  note: string;
  midi: number;
  lane: number;
  finger: number;
  label: string;
  bow: "⊓" | "V";
  hit?: HitKind;
  matchFrames: number;
  totalFrames: number;
};

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string };

const LANE_COLORS = ["#e0a040", "#d9734e", "#5fb3a1", "#6c8fe0"];

export function ViolinHero({ songs, initial }: { songs: SongInfo[]; initial: Song }) {
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const router = useRouter();

  const { song, loading, failed, open } = useOpenSong(initial);
  const [songId, setSongId] = useState(initial.id);
  const [tempo, setTempo] = useState(song.bpm);
  const [guideViolin, setGuideViolin] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [micMode, setMicMode] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [counts, setCounts] = useState({ perfect: 0, good: 0, miss: 0 });
  const [feedback, setFeedback] = useState<{ text: string; color: string } | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ score: number; acc: number; maxCombo: number; perfect: number; good: number; miss: number; xp: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ensRef = useRef<Ensemble | null>(null);
  const micRef = useRef<Mic | null>(null);
  const rafRef = useRef(0);
  const notesRef = useRef<NoteState[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const statsRef = useRef({ score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0 });
  /** Các cú chạm chờ chấm, kèm đúng thời điểm chạm (không phải lúc vẽ khung hình kế tiếp). */
  const tapsRef = useRef<{ lane: number; at: number }[]>([]);
  const runRef = useRef(0);
  useWakeLock(playing);

  const tap = (lane: number) => {
    if (ensRef.current) tapsRef.current.push({ lane, at: ensRef.current.elapsed() });
  };

  useEffect(() => {
    setTempo(song.bpm);
  }, [song]);

  useEffect(() => () => stop(), []);  

  function stop() {
    runRef.current++;
    cancelAnimationFrame(rafRef.current);
    ensRef.current?.stop();
    micRef.current?.stop();
    micRef.current = null;
    setPlaying(false);
    setHeard(null);
  }

  function spawnParticles(x: number, y: number, color: string, count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI + Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 4.5;
      particlesRef.current.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.5, life: 1, color });
    }
  }

  async function start(useMic: boolean) {
    stop();
    setErr(null);
    setSummary(null);
    setMicMode(useMic);
    const mine = runRef.current;

    let m: Mic | null = null;
    if (useMic) {
      try {
        m = new Mic();
        await m.start();
        if (mine !== runRef.current) return m.stop(); // đã bấm lại hoặc rời trang trong lúc chờ quyền micro
        micRef.current = m;
      } catch {
        if (mine !== runRef.current) return;
        setErr(t("c.errMic"));
        return;
      }
    }

    const e = (ensRef.current ??= new Ensemble());
    const tl = e.play(song, tempo, { violin: guideViolin, viola: true, piano: true, cello: true, click: true }, 1);

    notesRef.current = tl.violin.map((n, i) => {
      const f = fingeringFor(n.note);
      const lane = f ? f.string : n.midi >= 76 ? 3 : n.midi >= 69 ? 2 : n.midi >= 62 ? 1 : 0;
      return {
        t: n.t,
        dur: n.dur,
        note: n.note,
        midi: n.midi,
        lane,
        finger: f?.finger ?? 4,
        label: noteName(n.note, lang),
        bow: i % 2 === 0 ? "⊓" : "V",
        matchFrames: 0,
        totalFrames: 0,
      };
    });

    particlesRef.current = [];
    tapsRef.current = [];
    statsRef.current = { score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0 };
    setScore(0);
    setCombo(0);
    setCounts({ perfect: 0, good: 0, miss: 0 });
    setFeedback(null);
    setPlaying(true);

    const lookAhead = 2.6; // seconds visible above strike zone

    let heardAt = 0;
    const frame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1); // iPhone gấp 3: tô nhiều hơn gấp đôi mà mắt không thấy khác
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      const ctx = canvas.getContext("2d")!;
      ctx.save();
      ctx.scale(dpr, dpr);

      const elapsed = e.elapsed() - (m ? (getMicDelay() ?? 0) : 0);
      const strikeY = h - 62;
      const laneW = w / 4;
      const pxPerSec = (strikeY - 16) / lookAhead;

      // Read mic or tap
      let fn: ReturnType<typeof freqToNote> | null = null;
      if (m) {
        const p = m.read();
        if (p) fn = freqToNote(toConcert(p.freq));
        const now = performance.now();
        if (now - heardAt >= 100) {
          heardAt = now;
          setHeard(fn ? `${noteName(fn.note, lang)} (${fn.cents > 0 ? "+" : ""}${fn.cents}c)` : null);
        }
      }

      // Evaluate notes
      const score = (n: NoteState, kind: HitKind) => {
        n.hit = kind;
        const st = statsRef.current;
        st.combo++;
        st.maxCombo = Math.max(st.maxCombo, st.combo);
        const mult = st.combo >= 25 ? 4 : st.combo >= 12 ? 3 : st.combo >= 5 ? 2 : 1;
        st.score += (kind === "perfect" ? 100 : 60) * mult;
        st[kind]++;
        setScore(st.score);
        setCombo(st.combo);
        setCounts({ perfect: st.perfect, good: st.good, miss: st.miss });
        setFeedback({ text: kind === "perfect" ? "PERFECT!" : "GOOD!", color: kind === "perfect" ? "#5fb3a1" : "#e2b45b" });
        spawnParticles(n.lane * laneW + laneW / 2, strikeY, LANE_COLORS[n.lane]);
      };
      // Mỗi cú chạm chỉ ăn một nốt: nốt sớm nhất của dây đó còn trong tầm
      const taps = tapsRef.current;
      tapsRef.current = [];
      if (!useMic) {
        for (const { lane, at } of taps) {
          const n = notesRef.current.find((x) => !x.hit && x.lane === lane && at >= x.t - 0.14 && at <= x.t + Math.min(x.dur, 0.5) + 0.14);
          if (n) score(n, Math.abs(at - n.t) <= 0.12 ? "perfect" : "good");
        }
      }

      for (const n of notesRef.current) {
        if (n.hit) continue;
        // In window
        if (elapsed >= n.t - 0.14 && elapsed <= n.t + Math.min(n.dur, 0.5) + 0.14) {
          if (useMic && fn) {
            n.totalFrames++;
            if (fn.midi === n.midi && Math.abs(fn.cents) <= 50) {
              n.matchFrames++;
              score(n, Math.abs(fn.cents) <= 30 ? "perfect" : "good");
            }
          }
        } else if (elapsed > n.t + Math.min(n.dur, 0.5) + 0.16) {
          n.hit = "miss";
          const st = statsRef.current;
          st.combo = 0;
          st.miss++;
          setCombo(0);
          setCounts({ perfect: st.perfect, good: st.good, miss: st.miss });
          setFeedback({ text: "MISS", color: "#e0675e" });
        }
      }

      // Draw background
      ctx.fillStyle = "#110c16";
      ctx.fillRect(0, 0, w, h);

      // Lanes
      for (let l = 0; l < 4; l++) {
        const x = l * laneW;
        ctx.fillStyle = l % 2 === 0 ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.04)";
        ctx.fillRect(x, 0, laneW, h);
        // String line
        ctx.strokeStyle = LANE_COLORS[l] + "44";
        ctx.lineWidth = 3 - l * 0.4;
        ctx.beginPath();
        ctx.moveTo(x + laneW / 2, 0);
        ctx.lineTo(x + laneW / 2, h);
        ctx.stroke();
      }

      // Strike zone bar
      ctx.fillStyle = "rgba(226,180,91,0.12)";
      ctx.fillRect(0, strikeY - 18, w, 36);
      ctx.strokeStyle = "#e2b45b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, strikeY);
      ctx.lineTo(w, strikeY);
      ctx.stroke();

      // Target circles on strike zone
      for (let l = 0; l < 4; l++) {
        const cx = l * laneW + laneW / 2;
        ctx.strokeStyle = LANE_COLORS[l];
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, strikeY, 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = LANE_COLORS[l];
        ctx.font = "700 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(stringLabel(l, lang), cx, h - 18);
      }

      // Falling notes
      for (const n of notesRef.current) {
        const y = strikeY - (n.t - elapsed) * pxPerSec;
        const tailH = Math.max(24, n.dur * pxPerSec);
        if (y + 24 < 0 || y - tailH > h) continue;
        if (n.hit === "perfect" || n.hit === "good") continue;

        const cx = n.lane * laneW + laneW / 2;
        const col = n.hit === "miss" ? "#6b6070" : LANE_COLORS[n.lane];

        // Sustain tail
        ctx.fillStyle = col + "55";
        ctx.beginPath();
        ctx.roundRect(cx - 10, y - tailH, 20, tailH, 8);
        ctx.fill();

        // Note pill
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(cx - 26, y - 16, 52, 32, 16);
        ctx.fill();

        ctx.fillStyle = "#110c16";
        ctx.font = "800 12px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${n.label}·${n.finger}`, cx, y);
        ctx.fillStyle = "#f6eddf";
        ctx.font = "700 11px sans-serif";
        ctx.fillText(n.bow, cx + 34, y);
      }

      // Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.04;
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      if (elapsed > tl.total + 0.5) {
        finish();
        return;
      }
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
  }

  async function finish() {
    stop();
    const st = statsRef.current;
    const total = Math.max(1, st.perfect + st.good + st.miss);
    const acc = Math.round(((st.perfect + st.good * 0.65) / total) * 100);
    const mins = Math.max(1, Math.round((song.measures.length * song.beatsPerBar) / tempo));
    const xp = Math.max(5, Math.round(acc / 5) + mins * 2);
    setSummary({ ...st, acc, xp });
    try {
      await api("/api/practice", "POST", { minutes: mins, kind: "free", note: `Violin Hero: ${song.title} (${acc}%)` });
      router.refresh();
    } catch {
      /* ignore */
    }
  }

  // Keyboard shortcuts 1/2/3/4 for No-Mic mode
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (!playing || micMode) return;
      const idx = ["1", "2", "3", "4"].indexOf(ev.key);
      if (idx >= 0 && !ev.repeat) tap(idx);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, micMode]);

  const mult = combo >= 25 ? 4 : combo >= 12 ? 3 : combo >= 5 ? 2 : 1;
  const tapping = playing && !micMode;
  // Điểm đổi liên tục lúc chơi, đừng dựng lại cả trăm dòng chọn bài theo
  const options = useMemo(
    () =>
      songs.map((s) => (
        <option key={s.id} value={s.id}>
          {s.title} ({t(`tier.${s.difficulty}`)})
        </option>
      )),
    [songs, t],
  );

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto">
          <label className="hidden text-sm font-semibold text-muted sm:block">{t("hr.pickSong")}</label>
          <select aria-label={t("hr.pickSong")} value={songId} disabled={playing} onChange={(e) => {
            setSongId(e.target.value);
            void open(e.target.value);
          }} className="input min-w-0 sm:!w-auto sm:max-w-xs">
            {options}
          </select>
        </div>
        <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-3 sm:w-auto">
          <label className="flex w-full items-center gap-3 text-sm sm:w-auto">
            <span className="text-muted">{t("pa.tempo")}</span>
            <input type="range" min={Math.round(song.bpm * 0.5)} max={Math.round(song.bpm * 1.2)} value={tempo} disabled={playing} onChange={(e) => setTempo(Number(e.target.value))} className="min-w-0 flex-1 accent-[#e2b45b]" />
            <b className="w-20 text-right tabular-nums">{tempo} BPM</b>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={guideViolin} disabled={playing} onChange={(e) => setGuideViolin(e.target.checked)} className="accent-[#e2b45b]" />
            {t("hr.guide")}
          </label>
        </div>
      </div>

      {/* HUD + Canvas Highway */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-white/[0.03] px-5 py-3">
          <div className="flex items-center gap-6">
            <div>
              <div className="text-[10px] tracking-widest text-muted uppercase">{t("hr.score")}</div>
              <div className="font-display text-2xl font-bold text-gold">{score.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[10px] tracking-widest text-muted uppercase">{t("hr.combo")}</div>
              <div className="font-display text-2xl font-bold text-teal">
                {combo} <span className="text-sm text-amber">×{mult}</span>
              </div>
            </div>
            <div className="hidden gap-3 text-xs sm:flex">
              <span className="text-teal">{t("hr.perfect")}: {counts.perfect}</span>
              <span className="text-gold">{t("hr.good")}: {counts.good}</span>
              <span className="text-red-400">{t("hr.miss")}: {counts.miss}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {feedback && (
              <span className="animate-pop font-display text-lg font-bold" style={{ color: feedback.color }}>
                {feedback.text}
              </span>
            )}
            {playing && micMode && (
              <span className="chip text-xs">
                <Icon name="mic" className="h-3.5 w-3.5 text-gold" /> {heard ?? "…"}
              </span>
            )}
          </div>
        </div>

        <div className="relative" data-dark-stage="true">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              if (!tapping) return;
              const r = e.currentTarget.getBoundingClientRect();
              tap(Math.max(0, Math.min(3, Math.floor(((e.clientX - r.left) / r.width) * 4))));
            }}
            style={{ touchAction: tapping ? "none" : undefined }}
            className="block h-[320px] w-full bg-[#110c16] sm:h-[400px] lg:h-[440px] xl:h-[480px]" />
          {!playing && !summary && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#110c16]/80 p-6 text-center text-[#F6EDDF] backdrop-blur-sm">
              <h2 className="font-display text-xl font-bold sm:text-3xl">{song.title}</h2>
              <p className="max-w-md text-sm text-[#F6EDDF]/85">{song.description}</p>
              {(loading || failed) && <p role="status" className="text-sm text-[#F6EDDF]/85">{loading ? t("c.loading") : t("c.errGeneric")}</p>}
              <div className="btn-row flex flex-wrap justify-center gap-3">
                <button disabled={loading} onClick={() => start(true)} className="btn btn-gold">
                  <Icon name="mic" className="h-4 w-4" /> {t("hr.start")}
                </button>
                <button disabled={loading} onClick={() => start(false)} className="btn btn-ghost">
                  {t("hr.startNoMic")}
                </button>
              </div>
              <p className="text-xs text-[#F6EDDF]/75">
                {en
                  ? "Without the mic, tap the lanes in time."
                  : "Không dùng micro thì chạm vào cột dây đúng nhịp."}
              </p>
            </div>
          )}

          {summary && (
            <div className="animate-pop absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#110c16]/90 p-6 text-center backdrop-blur-md">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gold/20 text-gold">
                <Icon name="trophy" className="h-8 w-8" />
              </div>
              <h2 className="font-display text-4xl font-bold text-gold">{summary.score.toLocaleString()}</h2>
              <div className="flex flex-wrap justify-center gap-4 text-sm">
                <span>{t("hr.accuracy")}: <b className="text-teal">{summary.acc}%</b></span>
                <span>{t("hr.maxCombo")}: <b className="text-gold">{summary.maxCombo}</b></span>
                <span>{t("hr.perfect")}: <b>{summary.perfect}</b></span>
                <span>{t("hr.good")}: <b>{summary.good}</b></span>
                <span>{t("hr.miss")}: <b>{summary.miss}</b></span>
              </div>
              <div className="chip !border-teal/40 !bg-teal/15 text-teal">{t("hr.earned", { xp: summary.xp })}</div>
              <div className="btn-row mt-2 flex gap-3">
                <button onClick={() => start(micMode)} className="btn btn-gold">
                  {t("c.retry")}
                </button>
                <button onClick={() => setSummary(null)} className="btn btn-ghost">
                  {t("hr.pickSong")}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Tap Controls (especially useful in No-Mic mode) + Stop button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-white/[0.02] p-3">
          <div className="grid min-w-full flex-1 grid-cols-4 gap-2 sm:min-w-0">
            {STRINGS.map((st, i) => {
              const btnColor = i === 3 ? "#A37524" : st.color;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={!playing || micMode}
                  onPointerDown={() => tap(i)}
                  className="touch-none rounded-xl py-2.5 pointer-coarse:py-5 text-center text-xs font-bold transition active:scale-95 disabled:opacity-65"
                  style={{ background: btnColor + "22", border: `1px solid ${btnColor}88`, color: btnColor }}
                >
                  {i + 1}. {stringLabel(i, lang)}
                </button>
              );
            })}
          </div>
          {playing && (
            <button onClick={stop} className="btn btn-ghost">
              {t("hr.stop")}
            </button>
          )}
        </div>
      </div>
      {err && <p className="rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
    </div>
  );
}
