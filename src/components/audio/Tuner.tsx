"use client";
import { Icon } from "@/components/art/Icons";
import { useEffect, useRef, useState } from "react";
import { referenceTone } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { A4_MAX, A4_MIN, getA4, setA4 as saveA4, toConcert } from "@/lib/audio/tuning";
import { freqToNote, noteName, noteToMidi, STRINGS, stringLabel } from "@/lib/music";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";
import { useWakeLock } from "@/lib/use-wake-lock";
import { NumberField } from "../NumberField";
import { ViolinSvg } from "../ViolinArt";
import { Gauge } from "./Gauge";

/** Tuner violin: tự nhận dây gần nhất hoặc chọn dây, kim lệch cent, đồ thị cao độ, phát nốt chuẩn. */
export function Tuner() {
  const t = useT();
  const lang = useLang();
  const [on, setOn] = useState(false);
  const [mode, setMode] = useState<"auto" | number>("auto");
  const [freq, setFreq] = useState<number | null>(null);
  const [cents, setCents] = useState<number | null>(null);
  const [strIdx, setStrIdx] = useState<number | null>(null);
  const [tuned, setTuned] = useState<boolean[]>([false, false, false, false]);
  const [history, setHistory] = useState<(number | null)[]>(Array(90).fill(null));
  const [err, setErr] = useState<string | null>(null);
  const [a4, setA4] = useState(440);
  useWakeLock(on);
  const mic = useRef<Mic | null>(null);
  const raf = useRef(0);
  const holdRef = useRef<{ idx: number; since: number } | null>(null);
  const logged = useRef(false);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => setA4(getA4()), []);
  useEffect(() => () => { cancelAnimationFrame(raf.current); mic.current?.stop(); stopRef.current(); }, []);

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
      setOn(true);
    } catch {
      setErr(t("tu.errMic"));
      return;
    }
    let drawn = 0;
    const loop = (now: number) => {
      raf.current = requestAnimationFrame(loop);
      if (now - drawn < 30) return; // micro đo khoảng 90 lần/giây; kim vẽ 30 lần/giây đã mượt
      drawn = now;
      const p = mic.current?.read();
      if (p) {
        const f = toConcert(p.freq);
        let idx = typeof modeRef.current === "number" ? modeRef.current : 0;
        if (modeRef.current === "auto") {
          let best = Infinity;
          STRINGS.forEach((s, i) => {
            const d = Math.abs(69 + 12 * Math.log2(f / 440) - noteToMidi(s.note));
            if (d < best) {
              best = d;
              idx = i;
            }
          });
        }
        const c = Math.round((69 + 12 * Math.log2(f / 440) - noteToMidi(STRINGS[idx].note)) * 100);
        setFreq(p.freq);
        setStrIdx(idx);
        setCents(c);
        setHistory((h) => [...h.slice(1), Math.max(-50, Math.min(50, c))]);
        if (Math.abs(c) <= 5) {
          if (!holdRef.current || holdRef.current.idx !== idx) holdRef.current = { idx, since: performance.now() };
          else if (performance.now() - holdRef.current.since > 1000) {
            setTuned((prev) => {
              if (prev[idx]) return prev;
              const n = prev.map((v, i) => (i === idx ? true : v));
              if (n.every(Boolean) && !logged.current) {
                logged.current = true;
                api("/api/practice", "POST", { minutes: 2, kind: "tuner" }).catch(() => undefined);
              }
              return n;
            });
          }
        } else holdRef.current = null;
      } else {
        setHistory((h) => [...h.slice(1), null]);
        setCents(null);
        holdRef.current = null;
      }
    };
    raf.current = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf.current);
    mic.current?.stop();
    mic.current = null;
    setOn(false);
    setCents(null);
  }
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const s = strIdx != null ? STRINGS[strIdx] : null;
  const status = cents == null ? t("tu.idle") : Math.abs(cents) <= 5 ? t("tu.inTune") : cents < 0 ? t("tu.low") : t("tu.high");
  const heard = freq ? freqToNote(toConcert(freq)) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="card p-5 sm:p-6">
        <div className="grid grid-cols-5 gap-2 sm:flex sm:flex-wrap">
          <button onClick={() => setMode("auto")} className={`chip min-w-0 justify-center whitespace-nowrap !rounded-xl !px-1 !py-2.5 sm:!px-4 ${mode === "auto" ? "!bg-gold !text-ink" : ""}`}>
            {t("tu.auto")}
          </button>
          {STRINGS.map((st, i) => (
            <button key={st.id} onClick={() => setMode(i)} aria-label={`${stringLabel(i, lang)} ${st.note}`} className={`chip min-w-0 justify-center whitespace-nowrap !rounded-xl !px-1 !py-2.5 sm:!px-4 ${mode === i ? "!text-ink" : ""}`} style={mode === i ? { background: st.color } : { borderColor: st.color + "66" }}>
              {tuned[i] && "✓ "}
              {stringLabel(i, lang)}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-col items-center text-center">
          <div className="font-display text-6xl font-bold" style={{ color: s?.color ?? "#e2b45b" }}>
            {strIdx != null ? stringLabel(strIdx, lang) : "–"}
          </div>
          <div className="text-sm text-muted">
            {s ? t("tu.string", { n: s.note, hz: (440 * Math.pow(2, (noteToMidi(s.note) - 69) / 12) * (a4 / 440)).toFixed(1) }) : t("tu.noSound")}
          </div>
          <Gauge cents={cents} active={on} tolerance={5} size={380} />
          <div className={`text-base font-semibold ${cents != null && Math.abs(cents) <= 5 ? "text-teal" : "text-cream"}`}>{on ? status : t("tu.enableHint")}</div>
          <div className="mt-1 text-sm text-muted">
            {heard && freq ? `${t("tu.heard")}: ${noteName(heard.note, lang)} ${heard.note} · ${freq.toFixed(1)} Hz · ${cents != null ? (cents > 0 ? "+" : "") + cents + " " + t("x.cent") : ""}` : "\u00a0"}
          </div>
        </div>

        {/* Đồ thị cao độ */}
        <svg viewBox="0 0 360 80" className="mt-4 w-full rounded-xl bg-black/25">
          <rect x="0" y={40 - 4} width="360" height="8" fill="#5fb3a1" opacity=".2" />
          <line x1="0" x2="360" y1="40" y2="40" stroke="#5fb3a1" strokeOpacity=".6" />
          <polyline fill="none" stroke="#e2b45b" strokeWidth="2" points={history.map((v, i) => (v == null ? "" : `${i * 4},${40 - (v / 50) * 36}`)).filter(Boolean).join(" ")} />
        </svg>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {on ? (
            <button onClick={stop} className="btn btn-ghost">
              <Icon name="stop" className="h-4 w-4" /> {t("tu.disable")}
            </button>
          ) : (
            <button onClick={start} className="btn btn-gold">
              <Icon name="mic" className="h-4 w-4" /> {t("tu.enable")}
            </button>
          )}
          <label className="flex items-center gap-2 text-sm text-muted">
            {t("tu.a4")}
            <NumberField min={A4_MIN} max={A4_MAX} value={a4} onChange={(v) => { saveA4(v); setA4(getA4()); }} className="input !w-16 !px-2 !py-1 text-center" />
            Hz
          </label>
        </div>
        {err && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
      </div>

      <div className="space-y-4">
        <div className="card p-5">
          <h3 className="font-display text-lg font-bold">{t("tu.refTitle")}</h3>
          <p className="mb-3 text-sm text-muted">{t("tu.refDesc")}</p>
          <div className="grid grid-cols-2 gap-2">
            {STRINGS.map((st, i) => (
              <button
                key={st.id}
                onClick={() => {
                  stopRef.current();
                  stopRef.current = referenceTone(st.note, 3);
                }}
                className="flex min-h-12 items-center justify-between rounded-xl px-3.5 py-2 text-left transition hover:scale-[1.03]"
                style={{ background: st.color + "26", border: `1px solid ${st.color}66` }}
              >
                <span className="font-display text-lg font-bold">
                  {stringLabel(i, lang)} <span className="text-xs font-normal text-muted">{st.note}</span>
                </span>
                <Icon name="volume" className="h-4 w-4 text-muted" />
              </button>
            ))}
          </div>
        </div>
        <div className="card flex justify-center p-3">
          <ViolinSvg className="h-64" vibrating={on && cents != null ? strIdx : null} />
        </div>
      </div>
    </div>
  );
}
