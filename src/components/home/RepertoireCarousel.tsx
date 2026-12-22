"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/art/Icons";

export type SongCardItem = {
  id: string;
  title: string;
  composer: string;
  difficulty: string;
  bpm: number;
  previewSeq: string;
};

/** Băng chuyền kho nhạc phạm vi công cộng với nút nghe thử ~10s (tải âm thanh lười khi bấm). */
export function RepertoireCarousel({ items, en }: { items: SongCardItem[]; en: boolean }) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<number | null>(null);

  async function togglePlay(item: SongCardItem) {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    stopRef.current?.();
    stopRef.current = null;
    if (playingId === item.id) {
      setPlayingId(null);
      return;
    }
    setPlayingId(item.id);
    try {
      const { playSpec } = await import("@/lib/audio/engine");
      const res = playSpec(item.previewSeq, item.bpm, { vibrato: true });
      stopRef.current = res.stop;
      timerRef.current = window.setTimeout(() => {
        stopRef.current = null;
        setPlayingId(null);
      }, Math.min(10000, res.duration * 1000 + 200));
    } catch {
      setPlayingId(null);
    }
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory">
      {items.map((item) => {
        const isOn = playingId === item.id;
        return (
          <div key={item.id} className="card flex w-72 shrink-0 snap-start flex-col justify-between p-5 transition hover:border-gold/35">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="chip !px-2.5 !py-0.5 text-gold">{item.difficulty}</span>
                <span className="text-muted">{item.bpm} BPM</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold leading-snug text-cream">
                <Link href={`/ban-nhac/${item.id}`} className="inline-flex min-h-10 items-center hover:text-gold">
                  {item.title}
                </Link>
              </h3>
              <p className="mt-1 text-sm text-muted">{item.composer}</p>
            </div>
            <button type="button" onClick={() => togglePlay(item)} className={`mt-5 btn !py-2 text-sm ${isOn ? "btn-gold" : "btn-ghost"}`}>
              <Icon name={isOn ? "stop" : "play"} className="h-3.5 w-3.5" />
              {isOn ? (en ? "Stop" : "Dừng") : (en ? "Listen" : "Nghe thử")}
            </button>
          </div>
        );
      })}
    </div>
  );
}
