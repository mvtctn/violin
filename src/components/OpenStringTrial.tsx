"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics-client";
import { referenceTone } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { useLang } from "@/lib/i18n-client";
import { noteName } from "@/lib/music";
import { IN_TUNE_CENTS, NEAR_CENTS, SAMPLES_NEEDED, centsFromA, nearestOpenString, summarize, type SoundCheck } from "@/lib/open-string";
import { Icon } from "./art/Icons";
import { Gauge } from "./audio/Gauge";

type Mode = "violin" | "voice";
type Phase = "idle" | "starting" | "listening" | "done";

const TICK_MS = 50;
/** Bỏ qua tiếng nốt mẫu còn vang trong phòng. */
const SETTLE_TICKS = 10;
const QUIET_HINT_TICKS = 160;

/** Khách kéo dây La (hoặc ngân nốt La) và biết ngay cao hay thấp. */
export function OpenStringTrial() {
  const lang = useLang();
  const en = lang === "en";
  const [mode, setMode] = useState<Mode>("violin");
  const [phase, setPhase] = useState<Phase>("idle");
  const [cents, setCents] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [result, setResult] = useState<SoundCheck | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const mic = useRef<Mic | null>(null);
  const timer = useRef(0);
  const stopTone = useRef<(() => void) | null>(null);
  const run = useRef(0);

  function release() {
    run.current++;
    window.clearInterval(timer.current);
    mic.current?.stop();
    mic.current = null;
  }
  useEffect(
    () => () => {
      release();
      stopTone.current?.();
    },
    [],
  );

  function cancel() {
    release();
    setPhase("idle");
    setCents(null);
    setHint(null);
  }

  async function start(m: Mode) {
    release();
    stopTone.current?.();
    const id = run.current;
    setMode(m);
    setPhase("starting");
    setErr(null);
    setResult(null);
    setCents(null);
    setHint(null);
    setProgress(0);
    const input = new Mic();
    try {
      await input.start();
    } catch {
      input.stop();
      if (id !== run.current) return;
      setPhase("idle");
      setErr(
        en
          ? "The microphone is not available. Allow microphone access in your browser, then try again. You can also go straight to Lesson 1."
          : "Chưa dùng được micro. Hãy cho phép micro trong trình duyệt rồi thử lại, hoặc học luôn Bài 1 bên dưới.",
      );
      return;
    }
    if (id !== run.current) return input.stop();
    mic.current = input;
    setPhase("listening");
    let samples: number[] = [];
    let tick = 0;
    let quiet = 0;
    timer.current = window.setInterval(() => {
      const p = input.read();
      if (++tick <= SETTLE_TICKS) return;
      if (!p) {
        setCents(null);
        if (++quiet === QUIET_HINT_TICKS) {
          setHint(en ? "Nothing heard yet. Move closer to the microphone and play a little louder." : "Chưa nghe thấy gì. Hãy lại gần micro và kéo to hơn một chút.");
        }
        return;
      }
      quiet = 0;
      const c = centsFromA(p.freq, m === "voice");
      if (m === "violin" && Math.abs(c) > NEAR_CENTS) {
        samples = [];
        setProgress(0);
        setCents(null);
        const s = nearestOpenString(c);
        setHint(
          s === "A4"
            ? en ? "That note is far from A. Play the open A string without pressing any finger." : "Nốt này còn xa nốt La. Hãy kéo dây La buông, không bấm ngón."
            : en ? `That sounds like the ${s[0]} string. A is the second thinnest string, next to E.` : `Nghe giống dây ${noteName(s, "vi")}. Dây La là dây mảnh thứ hai, nằm cạnh dây Mi.`,
        );
        return;
      }
      setHint(null);
      samples.push(c);
      setCents(Math.round(c));
      setProgress(samples.length / SAMPLES_NEEDED);
      if (samples.length < SAMPLES_NEEDED) return;
      const r = summarize(samples);
      release();
      setResult(r);
      setCents(r?.cents ?? null);
      setPhase("done");
      track("trial_sound_check", { mode: m, in_tune: r?.inTune ?? false });
    }, TICK_MS);
  }

  function listen() {
    stopTone.current?.();
    stopTone.current = referenceTone("A4", 2.5);
  }

  const busy = phase === "starting" || phase === "listening";
  return (
    <section className="card grid items-center gap-6 p-5 sm:p-8 md:grid-cols-2">
      <div className="space-y-4">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{en ? "Play your A string" : "Kéo thử dây La"}</h1>
        <p className="leading-relaxed text-cream/85">
          {en
            ? "Turn on the microphone, play one long note, and see whether it is high or low. No account needed."
            : "Bật micro, kéo một nốt thật dài và xem ngay nốt đó cao hay thấp. Không cần đăng nhập."}
        </p>
        <div className="btn-row flex flex-wrap gap-3">
          {busy ? (
            <button type="button" onClick={cancel} className="btn btn-ghost">
              {en ? "Stop" : "Dừng"}
            </button>
          ) : (
            <button type="button" onClick={() => void start(mode)} className={`btn ${phase === "done" ? "btn-ghost" : "btn-gold"}`}>
              <Icon name="mic" className="h-4 w-4" />
              {phase === "done" ? (en ? "Try again" : "Thử lại") : en ? "Turn on the mic" : "Bật micro và kéo"}
            </button>
          )}
          {phase === "done" ? (
            <a href="#bai-1" className="btn btn-gold">
              {en ? "Continue to Lesson 1" : "Học tiếp Bài 1"}
            </a>
          ) : (
            <button type="button" onClick={listen} disabled={busy} className="btn btn-ghost disabled:opacity-40">
              <Icon name="play" className="h-4 w-4" />
              {en ? "Hear the A" : "Nghe nốt La"}
            </button>
          )}
        </div>
        {!busy && (
          <button type="button" onClick={() => void start(mode === "violin" ? "voice" : "violin")} className="text-sm text-gold underline underline-offset-4">
            {mode === "violin"
              ? en ? "No violin yet? Hum the A instead" : "Chưa có đàn? Ngân nốt La bằng giọng"
              : en ? "I have a violin" : "Mình có đàn, kéo dây La"}
          </button>
        )}
        <p className="text-sm text-muted">{en ? "The sound is analysed on your device and is not sent anywhere." : "Âm thanh được phân tích ngay trên máy bạn, không gửi đi đâu."}</p>
      </div>

      <div className="text-center" aria-live="polite">
        <div className="flex justify-center">
          <Gauge cents={cents} active={busy || phase === "done"} tolerance={IN_TUNE_CENTS} size={300} />
        </div>
        {phase === "listening" && (
          <>
            <p className="mt-2 min-h-12 text-cream/90">
              {hint ?? (mode === "voice" ? (en ? "Hum the A and hold it…" : "Ngân nốt La và giữ hơi…") : en ? "Play the open A string slowly…" : "Kéo dây La buông, chậm và đều…")}
            </p>
            <div className="mx-auto mt-2 h-2 w-48 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-teal transition-all" style={{ width: `${Math.min(1, progress) * 100}%` }} />
            </div>
          </>
        )}
        {phase === "starting" && <p className="mt-2 text-muted">{en ? "Turning on the microphone…" : "Đang bật micro…"}</p>}
        {phase === "done" && result && <Result r={result} mode={mode} en={en} />}
        {err && <p role="alert" className="mt-2 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
      </div>
    </section>
  );
}

function Result({ r, mode, en }: { r: SoundCheck; mode: Mode; en: boolean }) {
  const n = Math.abs(r.cents);
  const low = r.cents < 0;
  const voice = mode === "voice";
  const title = r.inTune
    ? voice ? (en ? "Right on the A" : "Bạn ngân đúng nốt La") : en ? "Your A string is in tune" : "Dây La của bạn rất chuẩn"
    : voice
      ? en ? `${n} cents ${low ? "below" : "above"} A` : `Bạn ngân ${low ? "thấp" : "cao"} hơn nốt La ${n} cent`
      : en ? `Your A string is ${n} cents ${low ? "low" : "high"}` : `Dây La đang ${low ? "thấp" : "cao"} ${n} cent`;
  const fix = voice
    ? en ? "Listen to the A once more, then hum along with it." : "Nghe lại nốt La mẫu rồi ngân theo."
    : low
      ? en ? "Turn the fine tuner clockwise a little, then play again." : "Vặn vít tinh chỉnh theo chiều kim đồng hồ một chút rồi kéo lại."
      : en ? "Turn the fine tuner counter-clockwise a little, then play again." : "Vặn vít tinh chỉnh ngược chiều kim đồng hồ một chút rồi kéo lại.";
  return (
    <div className="mt-2 space-y-1.5">
      <p className="font-display text-2xl font-bold text-gold">{title}</p>
      {!r.inTune && <p className="text-cream/90">{fix}</p>}
      <p className="text-sm text-muted">
        {r.steady
          ? en ? "The sound was steady." : "Âm thanh đều và ổn định."
          : voice
            ? en ? "The pitch wavered. Take a deep breath and hold the note." : "Cao độ còn dao động, hãy lấy hơi sâu và giữ đều."
            : en ? "The pitch wavered. Try a slower, more even bow." : "Cao độ còn dao động, hãy kéo vĩ chậm và đều hơn."}{" "}
        {!r.inTune && (en ? "100 cents is one semitone." : "100 cent bằng nửa cung.")}
      </p>
      {!voice && n > 50 && (
        <Link href="/len-day-violin" className="inline-block text-sm text-gold underline underline-offset-4">
          {en ? "Tune all four strings" : "Lên lại cả bốn dây"}
        </Link>
      )}
    </div>
  );
}
