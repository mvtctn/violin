"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Playhead } from "@/lib/audio/playhead";
import { useT } from "@/lib/i18n-client";
import { formatTime } from "./usePlayAlong";

export function EnsembleSeekBar({
  playhead,
  totalBeats,
  duration,
  totalBars,
  firstBar = 1,
  beatsPerBar,
  loading,
  onSeek,
}: {
  playhead: Playhead;
  totalBeats: number;
  duration: number;
  totalBars: number;
  /** Số của ô đầu, khi chỉ chơi một đoạn. */
  firstBar?: number;
  beatsPerBar: number;
  loading?: boolean;
  onSeek: (sec: number) => void;
}) {
  const t = useT();
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [dragFrac, setDragFrac] = useState(0);
  const [hoverFrac, setHoverFrac] = useState<number | null>(null);

  const timeRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const playedFrac = () => Math.max(0, Math.min(1, playhead.get() / Math.max(1, totalBeats)));

  // Vị trí đổi ở mỗi khung hình: sửa thẳng phần tử, không vẽ lại cả thanh
  useLayoutEffect(() => {
    let shown = "";
    const draw = () => {
      const frac = dragging ? dragFrac : Math.max(0, Math.min(1, playhead.get() / Math.max(1, totalBeats)));
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${frac})`;
      if (knobRef.current) knobRef.current.style.left = `${frac * 100}%`;
      const time = formatTime(frac * duration);
      if (time === shown) return;
      shown = time;
      if (timeRef.current) timeRef.current.textContent = time;
      trackRef.current?.setAttribute("aria-valuenow", String(Math.round(frac * duration)));
      trackRef.current?.setAttribute("aria-valuetext", `${time} / ${formatTime(duration)}`);
    };
    draw();
    return playhead.subscribe(draw);
  }, [playhead, totalBeats, duration, dragging, dragFrac]);

  const fracFromEvent = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const f = fracFromEvent(e.clientX);
    setDragging(true);
    setDragFrac(f);
    setHoverFrac(f);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const f = fracFromEvent(e.clientX);
    setHoverFrac(f);
    if (dragging) setDragFrac(f);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const f = fracFromEvent(e.clientX);
    setDragging(false);
    if (e.pointerType !== "mouse") setHoverFrac(null); // ngón tay nhấc lên thì không còn gì để chỉ
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    onSeek(f * duration);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const barDur = duration / Math.max(1, totalBars);
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onSeek(Math.max(0, playedFrac() * duration - barDur));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onSeek(Math.min(duration, playedFrac() * duration + barDur));
    } else if (e.key === "Home") {
      e.preventDefault();
      onSeek(0);
    } else if (e.key === "End") {
      e.preventDefault();
      onSeek(duration);
    }
  };

  const tooltipFrac = dragging ? dragFrac : hoverFrac;
  const tooltipSec = tooltipFrac !== null ? tooltipFrac * duration : 0;
  const tooltipBar =
    tooltipFrac !== null
      ? Math.min(totalBars, Math.max(1, Math.floor(tooltipFrac * totalBars) + 1))
      : 1;

  // Vẽ vạch ô nhịp gọn (giảm mật độ nếu bài rất dài để không rối mắt)
  const step = totalBars > 64 ? 4 : totalBars > 32 ? 2 : 1;
  const ticks = useMemo(
    () => Array.from({ length: Math.max(0, Math.ceil(totalBars / step) - 1) }, (_, i) => ({ frac: ((i + 1) * step) / totalBars, strong: ((i + 1) * step) % 4 === 0 })),
    [totalBars, step],
  );
  void beatsPerBar;

  return (
    <div className="flex items-center gap-2.5 select-none">
      <span ref={timeRef} className="min-w-8 text-right text-[11px] font-medium text-muted whitespace-nowrap tabular-nums sm:min-w-10" />

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={t("pa.seekLabel")}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setDragging(false);
          setHoverFrac(null);
        }}
        onPointerLeave={() => {
          if (!dragging) setHoverFrac(null);
        }}
        onKeyDown={handleKeyDown}
        className="group relative flex h-6 pointer-coarse:h-10 flex-1 cursor-pointer touch-none items-center outline-none focus-visible:ring-2 focus-visible:ring-gold/60 rounded-full"
      >
        {/* Tooltip ô nhịp & thời gian */}
        {tooltipFrac !== null && (
          <div
            className="pointer-events-none absolute -top-7 z-20 -translate-x-1/2 rounded-md border border-white/15 bg-ink/95 px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-cream shadow-lg tabular-nums"
            style={{ left: `${Math.max(8, Math.min(92, tooltipFrac * 100))}%` }}
          >
            {t("pa.barTime", { bar: tooltipBar + firstBar - 1, time: formatTime(tooltipSec) })}
          </div>
        )}

        {/* Rãnh nền */}
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/12 transition-[height] duration-150 group-hover:h-2.5 group-data-[drag=true]:h-2.5" data-drag={dragging}>
          {loading && (
            <div
              className="absolute inset-0 opacity-45"
              style={{
                background: "linear-gradient(90deg, transparent, rgba(226,180,91,0.45), transparent)",
                backgroundSize: "200% 100%",
                animation: "shimmer 1.4s linear infinite",
              }}
            />
          )}
          {/* Vạch ô nhịp & câu */}
          {ticks.map((tk) => (
            <span
              key={tk.frac}
              className={`pointer-events-none absolute inset-y-0 w-px ${tk.strong ? "bg-cream/40" : "bg-cream/15"}`}
              style={{ left: `${tk.frac * 100}%` }}
            />
          ))}
          {/* Phần đã phát */}
          <div
            ref={fillRef}
            className="absolute inset-0 origin-left bg-gradient-to-r from-gold to-rose"
            style={{ transform: "scaleX(0)" }} // trước khi trang chạy; sau đó draw() sửa thẳng
          />
        </div>

        {/* Nút kéo tròn */}
        <span
          ref={knobRef}
          className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 pointer-coarse:h-5 pointer-coarse:w-5 pointer-coarse:opacity-100 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-gold shadow-md transition-opacity duration-150 ${
            dragging ? "scale-110 opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
          }`}
        />
      </div>

      <span className="min-w-8 text-[11px] font-medium text-muted whitespace-nowrap tabular-nums sm:min-w-10">
        {formatTime(duration)}
      </span>
    </div>
  );
}
