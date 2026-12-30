"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { audio, click, makeBus } from "@/lib/audio/engine";
import { useLang, useT } from "@/lib/i18n-client";
import { useWakeLock } from "@/lib/use-wake-lock";
import { NumberField } from "@/components/NumberField";
import { Icon } from "@/components/art/Icons";

const STORE_KEY = "violit_metronome_v2";

type SoundKind = "woodblock" | "click";
type StoredMetro = {
  bpm: number;
  beats: number;
  unit: 4 | 8;
  subdiv: 1 | 2 | 3 | 4;
  accent: boolean;
  sound: SoundKind;
  volume: number;
};

const DEFAULT_METRO: StoredMetro = {
  bpm: 88,
  beats: 4,
  unit: 4,
  subdiv: 1,
  accent: true,
  sound: "woodblock",
  volume: 0.85,
};

function tempoMarking(bpm: number): string {
  if (bpm < 60) return "Largo";
  if (bpm < 76) return "Adagio";
  if (bpm < 100) return "Andante";
  if (bpm < 120) return "Moderato";
  if (bpm < 168) return "Allegro";
  return "Presto";
}

export function PracticeMetronome({
  presetBpm,
  onActiveChange,
  isFocused,
}: {
  presetBpm?: number | null;
  onActiveChange?: (on: boolean) => void;
  isFocused?: boolean;
}) {
  const t = useT();
  const en = useLang() === "en";
  const [bpm, setBpm] = useState(DEFAULT_METRO.bpm);
  const [beats, setBeats] = useState(DEFAULT_METRO.beats);
  const [unit, setUnit] = useState<4 | 8>(DEFAULT_METRO.unit);
  const [subdiv, setSubdiv] = useState<1 | 2 | 3 | 4>(DEFAULT_METRO.subdiv);
  const [accent, setAccent] = useState(DEFAULT_METRO.accent);
  const [sound, setSound] = useState<SoundKind>(DEFAULT_METRO.sound);
  const [volume, setVolume] = useState(DEFAULT_METRO.volume);
  const [on, setOn] = useState(false);
  const [curBeat, setCurBeat] = useState(-1);

  // Speed-up trainer
  const [rampOn, setRampOn] = useState(false);
  const [rampStep, setRampStep] = useState(4);
  const [rampBars, setRampBars] = useState(4);
  const [rampMax, setRampMax] = useState(140);

  useWakeLock(on);

  const timerRef = useRef<number>(0);
  const nextRef = useRef(0);
  const tickCountRef = useRef(0);
  const barCountRef = useRef(0);
  const busRef = useRef<GainNode | null>(null);
  const tapTimesRef = useRef<number[]>([]);
  const cfgRef = useRef({ bpm, beats, subdiv, accent, sound, volume, rampOn, rampStep, rampBars, rampMax });
  cfgRef.current = { bpm, beats, subdiv, accent, sound, volume, rampOn, rampStep, rampBars, rampMax };

  // Load saved settings
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw) as Partial<StoredMetro>;
        if (typeof s.bpm === "number") setBpm(Math.max(30, Math.min(240, s.bpm)));
        if (typeof s.beats === "number") setBeats(Math.max(1, Math.min(12, s.beats)));
        if (s.unit === 4 || s.unit === 8) setUnit(s.unit);
        if (s.subdiv === 1 || s.subdiv === 2 || s.subdiv === 3 || s.subdiv === 4) setSubdiv(s.subdiv);
        if (typeof s.accent === "boolean") setAccent(s.accent);
        if (s.sound === "woodblock" || s.sound === "click") setSound(s.sound);
        if (typeof s.volume === "number") setVolume(Math.max(0, Math.min(1, s.volume)));
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Save settings
  useEffect(() => {
    try {
      const s: StoredMetro = { bpm, beats, unit, subdiv, accent, sound, volume };
      window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  }, [bpm, beats, unit, subdiv, accent, sound, volume]);

  // Apply preset BPM from Daily Plan cards
  useEffect(() => {
    if (typeof presetBpm === "number" && presetBpm >= 30 && presetBpm <= 240) {
      setBpm(presetBpm);
    }
  }, [presetBpm]);

  useEffect(() => {
    if (busRef.current) {
      busRef.current.gain.value = volume;
    }
  }, [volume]);

  const stop = useCallback(() => {
    window.clearInterval(timerRef.current);
    setOn(false);
    setCurBeat(-1);
    onActiveChange?.(false);
  }, [onActiveChange]);

  const start = useCallback(() => {
    const c = audio();
    if (!busRef.current) busRef.current = makeBus(cfgRef.current.volume, 0, undefined, 0);
    busRef.current.gain.value = cfgRef.current.volume;
    nextRef.current = c.currentTime + 0.08;
    tickCountRef.current = 0;
    barCountRef.current = 0;
    setOn(true);
    onActiveChange?.(true);

    timerRef.current = window.setInterval(() => {
      const ctx = audio();
      // Trang bị che thì hẹn giờ chỉ chạy mỗi giây một lần, phải xếp trước nhiều hơn cho nhịp khỏi đứt
      const lookahead = document.hidden ? 1.6 : 0.14;
      // Máy vừa khựng: bỏ các phách đã qua (vẫn đếm đúng ô nhịp), không gõ dồn một tràng
      const step = 60 / cfgRef.current.bpm / cfgRef.current.subdiv;
      const missed = Math.floor((ctx.currentTime - nextRef.current) / step);
      if (missed > 0) {
        nextRef.current += missed * step;
        tickCountRef.current += missed;
      }
      while (nextRef.current < ctx.currentTime + lookahead) {
        const cfg = cfgRef.current;
        const subTotal = cfg.subdiv;
        const subIdx = tickCountRef.current % subTotal;
        const beatIdx = Math.floor(tickCountRef.current / subTotal) % cfg.beats;
        const isBarStart = beatIdx === 0 && subIdx === 0;

        if (isBarStart && tickCountRef.current > 0) {
          barCountRef.current += 1;
          if (cfg.rampOn && cfg.rampBars > 0 && barCountRef.current % cfg.rampBars === 0 && cfg.bpm < cfg.rampMax) {
            const nextBpm = Math.min(cfg.rampMax, cfg.bpm + cfg.rampStep);
            cfgRef.current.bpm = nextBpm;
            setBpm(nextBpm);
          }
        }

        const tAt = nextRef.current;
        if (cfg.sound === "woodblock" && subIdx === 0) {
          click(busRef.current!, tAt, cfg.accent && isBarStart);
        } else {
          // Soft crisp click (subdivisions quieter)
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "triangle";
          const freq = isBarStart && cfg.accent ? 880 : subIdx === 0 ? 600 : 420;
          osc.frequency.setValueAtTime(freq, tAt);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.65, tAt + 0.025);
          const peak = subIdx === 0 ? 0.38 : 0.16;
          g.gain.setValueAtTime(0.0001, tAt);
          g.gain.linearRampToValueAtTime(peak, tAt + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0001, tAt + 0.045);
          osc.connect(g).connect(busRef.current!);
          osc.start(tAt);
          osc.stop(tAt + 0.055);
        }

        if (subIdx === 0) {
          const delayMs = Math.max(0, (tAt - ctx.currentTime) * 1000);
          window.setTimeout(() => setCurBeat(beatIdx), delayMs);
        }

        nextRef.current += 60 / cfg.bpm / subTotal;
        tickCountRef.current += 1;
      }
    }, 25);
  }, [onActiveChange]);

  const handleTap = useCallback(() => {
    const now = performance.now();
    const list = tapTimesRef.current;
    if (list.length > 0 && now - list[list.length - 1] > 2200) list.length = 0;
    list.push(now);
    if (list.length > 4) list.shift();
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) sum += list[i] - list[i - 1];
      const avgMs = sum / (list.length - 1);
      const nextBpm = Math.max(30, Math.min(240, Math.round(60000 / avgMs)));
      setBpm(nextBpm);
    }
  }, []);

  // Keyboard shortcuts when metronome tab is focused
  useEffect(() => {
    if (!isFocused) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        if (on) stop();
        else start();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setBpm((b) => Math.min(240, b + (e.shiftKey ? 5 : 1)));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setBpm((b) => Math.max(30, b - (e.shiftKey ? 5 : 1)));
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        handleTap();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isFocused, on, start, stop, handleTap]);

  useEffect(() => () => window.clearInterval(timerRef.current), []);

  const swing = curBeat < 0 ? 0 : curBeat % 2 === 0 ? -24 : 24;
  const weightY = 30 + ((240 - bpm) / 210) * 52;

  return (
    <div className="touch-area space-y-4">
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-around">
        {/* Flat brand pendulum */}
        <svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0" aria-hidden="true">
          <path d="M28,112 L60,10 L92,112 Z" fill="#2A1B37" stroke="#CFA55B" strokeWidth="2" />
          <g
            style={{
              transform: `rotate(${swing}deg)`,
              transformOrigin: "60px 104px",
              transition: `transform ${Math.max(0.12, 60 / bpm)}s ease-in-out`,
            }}
          >
            <line x1="60" y1="104" x2="60" y2="20" stroke="#F6EDDF" strokeWidth="3" strokeLinecap="round" />
            <rect x="50" y={weightY} width="20" height="11" rx="3" fill="#CFA55B" />
          </g>
          <circle cx="60" cy="104" r="4" fill="#CFA55B" />
        </svg>

        <div className="text-center sm:text-left">
          <div className="font-display text-6xl font-bold leading-none text-[#CFA55B] tabular-nums">{bpm}</div>
          <div className="mt-1 text-xs font-semibold tracking-widest text-[#EED9A4] uppercase">
            BPM · {tempoMarking(bpm)}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            {Array.from({ length: beats }).map((_, i) => (
              <span
                key={i}
                className={`h-4 w-4 rounded-full border transition-transform ${
                  curBeat === i
                    ? i === 0 && accent
                      ? "scale-125 border-transparent bg-[#5FB3A1]"
                      : "scale-110 border-transparent bg-[#CFA55B]"
                    : "border-white/20 bg-white/15"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* BPM controls */}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setBpm((b) => Math.max(30, b - 5))} className="min-h-11 w-11 shrink-0 rounded-xl bg-[#171020] text-sm font-bold text-[#F6EDDF]">−5</button>
        <button type="button" onClick={() => setBpm((b) => Math.max(30, b - 1))} className="min-h-11 w-11 shrink-0 rounded-xl bg-[#171020] text-sm font-bold text-[#F6EDDF]">−1</button>
        <input
          type="range"
          min={30}
          max={240}
          value={bpm}
          aria-label="BPM"
          onChange={(e) => setBpm(Number(e.target.value))}
          className="flex-1 accent-[#CFA55B]"
        />
        <button type="button" onClick={() => setBpm((b) => Math.min(240, b + 1))} className="min-h-11 w-11 shrink-0 rounded-xl bg-[#171020] text-sm font-bold text-[#F6EDDF]">+1</button>
        <button type="button" onClick={() => setBpm((b) => Math.min(240, b + 5))} className="min-h-11 w-11 shrink-0 rounded-xl bg-[#171020] text-sm font-bold text-[#F6EDDF]">+5</button>
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button
          type="button"
          onClick={on ? stop : start}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold transition ${
            on ? "border border-white/20 bg-[#171020] text-[#F6EDDF]" : "bg-[#CFA55B] text-[#171020]"
          }`}
        >
          <Icon name={on ? "stop" : "play"} className="h-4 w-4" />
          {on ? t("c.stop") : t("p.start")}
        </button>
        <button
          type="button"
          onPointerDown={handleTap}
          onClick={(e) => e.detail === 0 && handleTap()}
          className="min-h-12 touch-none rounded-xl border border-[#CFA55B]/45 bg-[#171020] px-6 text-[15px] font-semibold text-[#EED9A4]"
        >
          Tap
        </button>
      </div>

      {/* Meter & subdivision */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-muted">{en ? "Meter" : "Nhịp"}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              [2, 4],
              [3, 4],
              [4, 4],
              [6, 8],
            ] as const).map(([b, u]) => (
              <button
                key={`${b}/${u}`}
                type="button"
                onClick={() => {
                  setBeats(b);
                  setUnit(u);
                }}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${beats === b && unit === u ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}
              >
                {b}/{u}
              </button>
            ))}
            <NumberField
              min={1}
              max={12}
              value={beats}
              aria-label="Custom beats"
              onChange={setBeats}
              className="!min-h-9 w-12 rounded-lg border border-white/15 bg-[#171020] px-2 py-1 text-center text-xs text-[#F6EDDF]"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-muted">{en ? "Subdivision" : "Chia phách"}</div>
          <div className="flex flex-wrap gap-1.5">
            {([
              [1, en ? "Off" : "Tắt"],
              [2, "♪×2"],
              [3, "3×"],
              [4, "♬×4"],
            ] as const).map(([sv, lbl]) => (
              <button
                key={sv}
                type="button"
                onClick={() => setSubdiv(sv)}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${subdiv === sv ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sound, Accent, Volume */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#171020] p-3 text-xs">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setSound("woodblock")} className={`min-h-9 rounded-lg px-3 font-semibold ${sound === "woodblock" ? "bg-[#CFA55B] text-[#171020]" : "text-muted"}`}>
            {en ? "Woodblock" : "Gõ gỗ"}
          </button>
          <button type="button" onClick={() => setSound("click")} className={`min-h-9 rounded-lg px-3 font-semibold ${sound === "click" ? "bg-[#CFA55B] text-[#171020]" : "text-muted"}`}>
            Click
          </button>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={accent} onChange={(e) => setAccent(e.target.checked)} className="accent-[#5FB3A1]" />
          <span>{en ? "Accent beat 1" : "Nhấn phách 1"}</span>
        </label>
        <label className="flex w-full items-center gap-3 sm:w-auto">
          <span className="text-muted">{en ? "Volume" : "Âm lượng"}</span>
          <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="min-w-0 flex-1 accent-[#CFA55B] sm:w-20 sm:flex-none" />
        </label>
      </div>

      {/* Optional Speed-up trainer */}
      <div className="rounded-2xl border border-white/10 bg-[#171020] p-3 text-xs">
        <label className="flex cursor-pointer items-center justify-between">
          <span className="font-semibold text-[#EED9A4]">{en ? "Speed-up trainer" : "Luyện tăng tốc tự động"}</span>
          <input type="checkbox" checked={rampOn} onChange={(e) => setRampOn(e.target.checked)} className="accent-[#CFA55B]" />
        </label>
        {rampOn && (
          <div className="mt-2 grid grid-cols-3 gap-2">
            <label className="space-y-0.5 text-muted">
              <span>+{en ? "BPM" : "BPM"}</span>
              <NumberField min={1} max={20} value={rampStep} onChange={setRampStep} className="w-full rounded-lg bg-[#2A1B37] px-2 py-1 text-[#F6EDDF]" />
            </label>
            <label className="space-y-0.5 text-muted">
              <span>{en ? "Every bars" : "Mỗi ô nhịp"}</span>
              <NumberField min={1} max={32} value={rampBars} onChange={setRampBars} className="w-full rounded-lg bg-[#2A1B37] px-2 py-1 text-[#F6EDDF]" />
            </label>
            <label className="space-y-0.5 text-muted">
              <span>{en ? "Max BPM" : "Dừng ở BPM"}</span>
              <NumberField min={40} max={240} value={rampMax} onChange={setRampMax} className="w-full rounded-lg bg-[#2A1B37] px-2 py-1 text-[#F6EDDF]" />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
