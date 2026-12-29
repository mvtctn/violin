"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { loudness, type Clip } from "@/lib/arrange/listen";
import { MAX_SECONDS } from "./useMelodyRecorder";

const TX = {
  vi: {
    title: "Chọn đoạn cần chép",
    help: (n: number) => `Bản thu dài hơn ${n} giây. Kéo thanh trượt tới chỗ giai điệu bắt đầu.`,
    from: "Bắt đầu từ",
    range: (a: string, b: string) => `Chép từ ${a} đến ${b}`,
    play: "Nghe đoạn này",
    pause: "Dừng nghe",
    go: "Chép đoạn này",
    cancel: "Hủy",
  },
  en: {
    title: "Choose the part to write down",
    help: (n: number) => `This recording is longer than ${n} seconds. Drag the slider to where the melody starts.`,
    from: "Start at",
    range: (a: string, b: string) => `From ${a} to ${b}`,
    play: "Listen to this part",
    pause: "Stop listening",
    go: "Write down this part",
    cancel: "Cancel",
  },
};

const BARS = 90;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Tệp dài hơn giới hạn: người dùng chọn chỗ bắt đầu thay vì luôn lấy phần đầu. */
export function ClipPicker({ clip, blob, en, onPick, onCancel }: { clip: Clip; blob: Blob; en: boolean; onPick: (start: number) => void; onCancel: () => void }) {
  const x = TX[en ? "en" : "vi"];
  const [start, setStart] = useState(0);
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const bars = useMemo(() => loudness(clip, BARS), [clip]);
  const end = Math.min(clip.seconds, start + MAX_SECONDS);

  useEffect(() => {
    const el = player.current;
    if (!el) return;
    const url = URL.createObjectURL(blob);
    el.src = url;
    return () => {
      el.pause();
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  function toggle() {
    const el = player.current;
    if (!el) return;
    if (playing) return el.pause();
    el.currentTime = start;
    void el.play().catch(() => setPlaying(false));
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold">{x.title}</h2>
        <p className="mt-1 text-sm text-muted">{x.help(MAX_SECONDS)}</p>
      </div>
      <svg viewBox={`0 0 ${BARS} 24`} preserveAspectRatio="none" className="h-16 w-full" aria-hidden>
        {bars.map((v, i) => {
          const at = ((i + 0.5) / BARS) * clip.seconds;
          const h = Math.max(1, v * 24);
          return <rect key={i} x={i + 0.15} y={(24 - h) / 2} width={0.7} height={h} fill={at >= start && at <= end ? "var(--color-gold)" : "currentColor"} opacity={at >= start && at <= end ? 1 : 0.25} />;
        })}
      </svg>
      <input
        type="range"
        min={0}
        max={Math.max(0, Math.floor(clip.seconds - 5))}
        step={1}
        value={start}
        aria-label={x.from}
        aria-valuetext={clock(start)}
        onChange={(e) => {
          player.current?.pause();
          setStart(Number(e.target.value));
        }}
        className="h-11 w-full accent-[var(--color-gold)]"
      />
      <p className="text-sm font-semibold tabular-nums" role="status">
        {x.range(clock(start), clock(end))}
      </p>
      <audio
        ref={player}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => e.currentTarget.currentTime >= end && e.currentTarget.pause()}
        className="hidden"
      />
      <div className="btn-row flex flex-wrap gap-3">
        <button type="button" className="btn btn-gold w-full sm:w-auto" onClick={() => onPick(start)}>
          {x.go}
        </button>
        <button type="button" className="btn btn-ghost flex-1 sm:flex-none" onClick={toggle}>
          {playing ? x.pause : x.play}
        </button>
        <button type="button" className="btn btn-ghost flex-1 sm:flex-none" onClick={onCancel}>
          {x.cancel}
        </button>
      </div>
    </div>
  );
}
