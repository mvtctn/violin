"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { referenceTone } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { noteToMidi, STRINGS } from "@/lib/music";
import { useWakeLock } from "@/lib/use-wake-lock";
import { useLang } from "@/lib/i18n-client";
import { Gauge } from "@/components/audio/Gauge";

/** Tuner mini gọn dùng lại AudioWorklet Mic và 4 dây buông G-D-A-E. */
export function PracticeMiniTuner({ onActiveChange }: { onActiveChange?: (on: boolean) => void }) {
  const en = useLang() === "en";
  const [on, setOn] = useState(false);
  const [cents, setCents] = useState<number | null>(null);
  const [noteLabel, setNoteLabel] = useState("—");
  const [freq, setFreq] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const micRef = useRef<Mic | null>(null);
  const rafRef = useRef(0);
  const wantRef = useRef(false);
  useWakeLock(on);

  const stop = () => {
    wantRef.current = false;
    cancelAnimationFrame(rafRef.current);
    micRef.current?.stop();
    micRef.current = null;
    setOn(false);
    setCents(null);
    setFreq(null);
    onActiveChange?.(false);
  };

  const toggle = async () => {
    if (on || wantRef.current) return stop();
    wantRef.current = true;
    setErr(null);
    try {
      const m = new Mic();
      await m.start();
      if (!wantRef.current) return m.stop(); // đã rời trang trong lúc chờ quyền micro
      micRef.current = m;
      setOn(true);
      onActiveChange?.(true);
      let drawn = 0;
      const tick = (now: number) => {
        rafRef.current = requestAnimationFrame(tick);
        if (now - drawn < 30) return;
        drawn = now;
        const p = micRef.current?.read();
        if (p) {
          let bestIdx = 0;
          let bestDist = Infinity;
          STRINGS.forEach((s, i) => {
            const d = Math.abs(69 + 12 * Math.log2(p.freq / 440) - noteToMidi(s.note));
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          });
          const c = Math.round((69 + 12 * Math.log2(p.freq / 440) - noteToMidi(STRINGS[bestIdx].note)) * 100);
          setFreq(p.freq);
          setCents(Math.max(-50, Math.min(50, c)));
          setNoteLabel(STRINGS[bestIdx].id);
        } else {
          setCents(null);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      wantRef.current = false;
      setErr(en ? "Microphone access denied." : "Không mở được micro. Hãy cấp quyền micro.");
    }
  };

  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center rounded-2xl bg-[#171020] p-4">
        <div className="mb-1 text-2xl font-bold text-[#CFA55B]">{noteLabel}</div>
        <Gauge cents={cents} active={on} size={260} />
        <div className="mt-1 text-xs text-muted tabular-nums">
          {freq ? `${freq.toFixed(1)} Hz` : en ? "Tap mic to tune" : "Bấm mở micro để lên dây"}
        </div>
        <button
          type="button"
          onClick={() => void toggle()}
          className={`mt-3 min-h-11 rounded-xl px-6 text-xs font-semibold ${on ? "border border-white/20 text-[#F6EDDF]" : "bg-[#CFA55B] text-[#171020]"}`}
        >
          {on ? (en ? "Stop mic" : "Tắt micro") : en ? "Start mic" : "Mở micro"}
        </button>
        {err && <p className="mt-2 text-xs text-red-300">{err}</p>}
      </div>

      <div className="grid grid-cols-4 gap-2">
        {STRINGS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => referenceTone(s.note, 2.2)}
            className="min-h-12 rounded-2xl border border-white/10 bg-[#171020] py-2 text-center transition hover:border-[#CFA55B]"
          >
            <div className="font-display text-lg font-bold text-[#F6EDDF]">{s.id}</div>
            <div className="text-[10px] text-muted">{s.label}</div>
          </button>
        ))}
      </div>

      <div className="text-right text-xs">
        <Link href="/tuner" className="font-semibold text-[#CFA55B] hover:underline">
          {en ? "Open full Tuner →" : "Mở trang Lên dây đầy đủ →"}
        </Link>
      </div>
    </div>
  );
}
