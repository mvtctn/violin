"use client";
import { useEffect, useRef, useState } from "react";
import { audio, makeBus } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { getA4 } from "@/lib/audio/tuning";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

const ROOTS = [
  { name: "G", midi: 55 },
  { name: "A", midi: 57 },
  { name: "B", midi: 59 },
  { name: "C", midi: 48 },
  { name: "D", midi: 50 },
  { name: "E", midi: 52 },
  { name: "F", midi: 53 },
  { name: "Bb", midi: 46 },
  { name: "Eb", midi: 51 },
  { name: "Ab", midi: 56 },
];

const JUST_RATIOS = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 9 / 5, 15 / 8];
const INTERVAL_NAMES = ["1", "m2", "M2", "m3", "M3", "P4", "TT", "P5", "m6", "M6", "m7", "M7"];

export function IntonationDrone({ compact, onActiveChange, presetRootMidi }: { compact?: boolean; onActiveChange?: (on: boolean) => void; presetRootMidi?: number | null }) {
  const t = useT();
  const lang = useLang();
  const [rootMidi, setRootMidi] = useState(50); // D3
  const [withFifth, setWithFifth] = useState(true);
  const [just, setJust] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [beatHz, setBeatHz] = useState<number | null>(null);
  const [centsOff, setCentsOff] = useState<number | null>(null);
  const [intervalLabel, setIntervalLabel] = useState<string>("");
  const nodes = useRef<{ stop: () => void; gain: GainNode } | null>(null);
  const mic = useRef<Mic | null>(null);
  const raf = useRef(0);

  const freqFor = (midi: number) => getA4() * Math.pow(2, (midi - 69) / 12);

  function stopDrone() {
    if (nodes.current) {
      nodes.current.stop();
      nodes.current = null;
    }
    setPlaying(false);
    onActiveChange?.(false);
  }

  function startDrone(nextRoot = rootMidi, nextFifth = withFifth, nextJust = just) {
    stopDrone();
    const c = audio();
    const bus = makeBus(0.28, 0, "cello", 0.7);
    const outGain = c.createGain();
    outGain.gain.setValueAtTime(0, c.currentTime);
    outGain.gain.linearRampToValueAtTime(0.45, c.currentTime + 0.18);
    outGain.connect(bus);

    const oscs: OscillatorNode[] = [];
    const rootF = freqFor(nextRoot);
    const freqs = nextFifth ? [rootF, nextRoot >= 55 ? rootF * (nextJust ? 1.5 : Math.pow(2, 7 / 12)) : rootF * (nextJust ? 1.5 : Math.pow(2, 7 / 12))] : [rootF];

    for (const f of freqs) {
      const o1 = c.createOscillator();
      o1.type = "triangle";
      o1.frequency.value = f;
      const o2 = c.createOscillator();
      o2.type = "sawtooth";
      o2.frequency.value = f * 1.0012;
      const g2 = c.createGain();
      g2.gain.value = 0.25;
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 950;
      o1.connect(lp);
      o2.connect(g2).connect(lp);
      lp.connect(outGain);
      o1.start();
      o2.start();
      oscs.push(o1, o2);
    }

    nodes.current = {
      gain: outGain,
      stop: () => {
        try {
          outGain.gain.cancelScheduledValues(c.currentTime);
          outGain.gain.setTargetAtTime(0, c.currentTime, 0.08);
          setTimeout(() => {
            oscs.forEach((o) => {
              try {
                o.stop();
              } catch {}
            });
            bus.disconnect();
          }, 280);
        } catch {}
      },
    };
    setPlaying(true);
    onActiveChange?.(true);
  }

  useEffect(() => {
    if (typeof presetRootMidi === "number") {
      setRootMidi(presetRootMidi);
    }
  }, [presetRootMidi]);

  async function toggleMic() {
    if (micOn) {
      cancelAnimationFrame(raf.current);
      mic.current?.stop();
      mic.current = null;
      setMicOn(false);
      setBeatHz(null);
      setCentsOff(null);
      return;
    }
    try {
      const m = new Mic();
      await m.start();
      mic.current = m;
      setMicOn(true);
      const tick = () => {
        const p = m.read();
        if (p) {
          const rootF = freqFor(rootMidi);
          const semi = ((Math.round(12 * Math.log2(p.freq / rootF)) % 12) + 12) % 12;
          const oct = Math.floor(Math.log2(p.freq / rootF));
          const ratio = just ? JUST_RATIOS[semi] : Math.pow(2, semi / 12);
          let targetF = rootF * ratio * Math.pow(2, oct);
          while (targetF / p.freq > 1.45) targetF /= 2;
          while (p.freq / targetF > 1.45) targetF *= 2;
          const cDiff = Math.round(1200 * Math.log2(p.freq / targetF));
          setCentsOff(cDiff);
          setBeatHz(Number(Math.abs(p.freq - targetF).toFixed(1)));
          setIntervalLabel(INTERVAL_NAMES[semi]);
        } else {
          setBeatHz(null);
          setCentsOff(null);
        }
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    } catch {}
  }

  useEffect(() => {
    return () => {
      stopDrone();
      cancelAnimationFrame(raf.current);
      mic.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`card space-y-4 ${compact ? "p-4" : "p-5 sm:p-6"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Icon name="wave" className="h-5 w-5 text-teal" /> {t("dr.title")}
        </h2>
        <button
          type="button"
          onClick={() => (playing ? stopDrone() : startDrone())}
          className={`btn text-sm ${playing ? "btn-ghost" : "btn-gold"}`}
        >
          {playing ? t("c.stop") : t("dr.start")}
        </button>
      </div>

      <div className="grid grid-cols-5 gap-2 sm:flex sm:flex-wrap">
        {ROOTS.map((r) => (
          <button
            key={r.name}
            type="button"
            onClick={() => {
              setRootMidi(r.midi);
              if (playing) startDrone(r.midi, withFifth, just);
            }}
            className={`chip justify-center !rounded-xl !px-3 !py-2 text-sm ${rootMidi === r.midi ? "!bg-gold !text-ink" : "hover:bg-white/10"}`}
          >
            {r.name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={withFifth}
            onChange={(e) => {
              setWithFifth(e.target.checked);
              if (playing) startDrone(rootMidi, e.target.checked, just);
            }}
            className="accent-[#e2b45b]"
          />
          <span>{t("dr.fifth")}</span>
        </label>
        <div className="flex overflow-hidden rounded-full border border-white/10 bg-white/[0.03]">
          <button
            type="button"
            onClick={() => {
              setJust(true);
              if (playing) startDrone(rootMidi, withFifth, true);
            }}
            className={`px-3 py-1 transition ${just ? "bg-teal text-ink font-semibold" : "text-muted"}`}
          >
            {t("dr.just")}
          </button>
          <button
            type="button"
            onClick={() => {
              setJust(false);
              if (playing) startDrone(rootMidi, withFifth, false);
            }}
            className={`px-3 py-1 transition ${!just ? "bg-gold text-ink font-semibold" : "text-muted"}`}
          >
            {t("dr.equal")}
          </button>
        </div>
        <button type="button" onClick={toggleMic} className={`chip !px-3 !py-1 text-xs ${micOn ? "!border-teal !bg-teal/20 !text-teal" : ""}`}>
          <Icon name="mic" className="h-3.5 w-3.5" /> {micOn ? t("dr.micOff") : t("dr.micOn")}
        </button>
      </div>

      {micOn && (
        <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-center text-sm">
          {centsOff !== null ? (
            <div className="flex flex-wrap items-center justify-center gap-4">
              <span>
                {t("dr.interval")}: <b className="text-gold">{intervalLabel}</b>
              </span>
              <span className={Math.abs(centsOff) <= 8 ? "text-teal font-bold" : Math.abs(centsOff) <= 20 ? "text-gold font-bold" : "text-red-400 font-bold"}>
                {centsOff > 0 ? `+${centsOff}` : centsOff} cents
              </span>
              <span className="text-muted">
                {t("dr.beats")}: <b className="text-cream">{beatHz} Hz</b>
              </span>
            </div>
          ) : (
            <span className="text-muted">{lang === "en" ? "Play a note against the drone…" : "Chơi một nốt trên nền drone…"}</span>
          )}
        </div>
      )}

      {!compact && <p className="text-xs text-muted">{t("dr.beatExplain")}</p>}
    </div>
  );
}
