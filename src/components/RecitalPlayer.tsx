"use client";
import { useRef, useState } from "react";
import { audio } from "@/lib/audio/engine";
import { useLang } from "@/lib/i18n-client";

/** Trình phát sân khấu ảo có vang phòng hòa nhạc & tiếng vỗ tay nhẹ tổng hợp. */
export function RecitalPlayer({ audioUrl }: { audioUrl: string }) {
  const lang = useLang();
  const en = lang === "en";
  const [hallOn, setHallOn] = useState(true);
  const [applauded, setApplauded] = useState(false);
  const ref = useRef<HTMLAudioElement>(null);

  function playApplause() {
    setApplauded(true);
    const c = audio();
    const dur = 3.2;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / c.sampleRate;
        const env = Math.min(1, t / 0.25) * Math.pow(1 - t / dur, 1.4);
        const clap = Math.random() > 0.992 ? 1.8 : 0.45;
        d[i] = (Math.random() * 2 - 1) * env * clap * 0.2;
      }
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    bp.Q.value = 0.6;
    const g = c.createGain();
    g.gain.value = 0.55;
    src.connect(bp).connect(g).connect(c.destination);
    src.start();
    setTimeout(() => setApplauded(false), 3200);
  }

  return (
    <div className="space-y-4">
      <audio
        ref={ref}
        src={audioUrl}
        controls
        onEnded={() => {
          if (hallOn) playApplause();
        }}
        className="w-full"
      />
      <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={hallOn} onChange={(e) => setHallOn(e.target.checked)} className="accent-[#e2b45b]" />
          <span>{en ? "Auto applause after performance" : "Tự động vỗ tay khi kết thúc"}</span>
        </label>
        <button type="button" onClick={playApplause} disabled={applauded} className="btn btn-gold !py-1.5 text-xs">
          👏 {en ? "Applause" : "Vỗ tay"}
        </button>
      </div>
    </div>
  );
}
