"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/art/Icons";

/** Nút nghe thử 8 giây ở Hero — chỉ tải engine & âm thanh khi người dùng bấm. */
export function HeroListenBtn({ labelPlay, labelStop }: { labelPlay: string; labelStop: string }) {
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<number | null>(null);

  async function toggle() {
    if (playing) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      stopRef.current?.();
      stopRef.current = null;
      setPlaying(false);
      return;
    }
    setPlaying(true);
    try {
      const { playSpec } = await import("@/lib/audio/engine");
      const res = playSpec("D4:1 F#4:1 A4:1 D5:1.5 C#5:0.5 B4:1 A4:2 G4:1 F#4:1 E4:1 D4:2", 96, { vibrato: true });
      stopRef.current = res.stop;
      timerRef.current = window.setTimeout(() => {
        stopRef.current = null;
        setPlaying(false);
      }, Math.min(8500, res.duration * 1000 + 250));
    } catch {
      setPlaying(false);
    }
  }

  return (
    <button type="button" onClick={toggle} className="btn btn-ghost">
      <Icon name={playing ? "stop" : "play"} className="h-4 w-4 text-gold" />
      <span>{playing ? labelStop : labelPlay}</span>
    </button>
  );
}
