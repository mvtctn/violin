"use client";
import { useRef, useState } from "react";
import { useT } from "@/lib/i18n-client";
import { formatTime } from "./usePlayAlong";

export function EnsembleSeekBar({
  elapsed,
  duration,
  totalBars,
  firstBar = 1,
  beatsPerBar,
  loading,
  onSeek,
}: {
  elapsed: number;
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

  const safeDur = Math.max(0.01, duration);
  const activeFrac = dragging ? dragFrac : Math.max(0, Math.min(1, elapsed / safeDur));
  const displaySec = activeFrac * safeDur;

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
      onSeek(Math.max(0, elapsed - barDur));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onSeek(Math.min(duration, elapsed + barDur));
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
  const ticks: { frac: number; strong: boolean }[] = [];
  for (let b = step; b < totalBars; b += step) {
    ticks.push({ frac: b / totalBars, strong: b % 4 === 0 });
  }
  void beatsPerBar;

  return (
    <div className="flex items-center gap-2.5 select-none">
      <span className="hidden w-10 text-right text-[11px] font-medium text-muted tabular-nums sm:inline">
        {formatTime(displaySec)}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={t("pa.seekLabel")}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(displaySec)}
        aria-valuetext={`${formatTime(displaySec)} / ${formatTime(duration)}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDragging(false)}
        onPointerLeave={() => {
          if (!dragging) setHoverFrac(null);
        }}
        onKeyDown={handleKeyDown}
        className="group relative flex h-6 flex-1 cursor-pointer touch-none items-center outline-none focus-visible:ring-2 focus-visible:ring-gold/60 rounded-full"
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
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold to-rose"
            style={{ width: `${activeFrac * 100}%` }}
          />
        </div>

        {/* Nút kéo tròn */}
        <span
          className={`pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-gold shadow-md transition-opacity duration-150 ${
            dragging ? "scale-110 opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
          }`}
          style={{ left: `${activeFrac * 100}%` }}
        />
      </div>

      <span className="hidden w-10 text-[11px] font-medium text-muted tabular-nums sm:inline">
        {formatTime(duration)}
      </span>
    </div>
  );
}
