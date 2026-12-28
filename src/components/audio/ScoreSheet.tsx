"use client";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Playhead } from "@/lib/audio/playhead";
import { useT } from "@/lib/i18n-client";
import type { Ev } from "@/lib/music";
import { lineAt, sheetLines, type SheetLine } from "@/lib/sheet-lines";
import { Icon } from "../art/Icons";
import { Staff, staffTop, STAFF_FOOT } from "../MusicArt";

type Mark = { color: string; sign: string } | null;

const ZOOMS = [0.7, 0.85, 1, 1.2, 1.45, 1.75];
/** Người dùng vừa tự cuộn thì để yên một lát rồi mới lật theo nhạc tiếp. */
const HANDS_OFF_MS = 4000;

const Line = memo(function Line({
  line,
  width,
  top,
  height,
  beatsPerBar,
  firstBar,
  active,
  playhead,
  marks,
  onSeekBeat,
}: {
  line: SheetLine;
  width: number;
  top: number;
  height: number;
  beatsPerBar: number;
  firstBar: number;
  active: number;
  playhead: Playhead | null;
  marks: Mark[];
  onSeekBeat: (beat: number) => void;
}) {
  const own = useMemo(() => marks.slice(line.note, line.note + line.notes), [marks, line]);
  const local = useMemo<Playhead | null>(() => playhead && { ...playhead, get: () => playhead.get() - line.beat }, [playhead, line]);
  const seek = useCallback((beat: number) => onSeekBeat(line.beat + beat), [onSeekBeat, line]);
  const frame = useMemo(() => ({ width, top, last: line.last }), [width, top, line.last]);
  return (
    <div style={{ height }}>
      <Staff events={line.events} marks={own} firstBar={firstBar + line.bar} active={active} beatsPerBar={beatsPerBar} playhead={local} onSeekBeat={seek} frame={frame} className="block h-full w-full" />
    </div>
  );
});

/** Khung lớn xem cả bản nhạc: nhiều dòng xếp từ trên xuống, tự lật theo nhạc, chạm vào nốt để tua. */
export function ScoreSheet({
  title,
  subtitle,
  badge,
  events,
  marks,
  active,
  beatsPerBar,
  firstBar,
  playhead,
  onSeekBeat,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  badge?: ReactNode;
  events: Ev[];
  marks: Mark[];
  active: number;
  beatsPerBar: number;
  firstBar: number;
  playhead: Playhead;
  onSeekBeat: (beat: number) => void;
  onClose: () => void;
  /** Thanh tua và các nút phát. */
  children: ReactNode;
}) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("violit-sheet-zoom") ?? NaN);
      return ZOOMS[saved] ? saved : 2;
    } catch {
      return 2;
    }
  });
  const [cur, setCur] = useState(0);
  const [shown, setShown] = useState({ from: 0, to: 12 });
  const heldUntil = useRef(0);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      setSize({ w: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h: el.clientHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const top = useMemo(() => staffTop(events), [events]);
  // Cỡ nốt theo khung: điện thoại vẫn được khoảng 3 ô mỗi dòng, iPad và máy tính thì nốt to dần
  const { lines, width, lineH } = useMemo(() => {
    const base = Math.max(0.6, Math.min(1.1, size.w / 880, size.h / 420));
    const lay = (scale: number) => {
      const width = size.w / scale;
      return { width, lineH: Math.round((STAFF_FOOT - top) * scale) + 6, lines: size.w > 0 ? sheetLines(events, beatsPerBar, width) : [] };
    };
    // Bài ngắn thì phóng to cho đầy khung, miễn là vẫn thấy trọn bài
    const fill = [2, 1.75, 1.5, 1.25].find((k) => {
      const { lines, lineH, width } = lay(base * k);
      return width >= 480 && lines.length * lineH + 12 <= size.h;
    });
    return lay(base * (fill ?? 1) * ZOOMS[zoom]);
  }, [size, zoom, top, events, beatsPerBar]);

  useEffect(() => {
    const find = () => setCur(lineAt(lines, playhead.get()));
    find();
    return playhead.subscribe(find);
  }, [lines, playhead]);

  // Chỉ dựng những dòng đang thấy: bài dài có vài nghìn nốt
  const look = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const from = Math.max(0, Math.floor(el.scrollTop / lineH) - 2);
    const to = Math.ceil((el.scrollTop + el.clientHeight) / lineH) + 2;
    setShown((v) => (v.from === from && v.to === to ? v : { from, to }));
  }, [lineH]);

  // Đổi bài, đổi cỡ nốt hay xoay máy: về ngay dòng đang chơi
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !lines.length) return;
    const i = lineAt(lines, playhead.get());
    el.scrollTop = i ? (i - 0.25) * lineH : 0;
    look();
  }, [lines, lineH, playhead, look]);

  // Lật như lật trang: đứng yên cho dễ đọc, chỉ cuộn khi dòng kế tiếp sắp khuất
  useEffect(() => {
    const el = box.current;
    if (!el || performance.now() < heldUntil.current) return;
    const y = cur * lineH;
    const next = Math.min(lines.length, cur + 2) * lineH;
    if (y >= el.scrollTop && next <= el.scrollTop + el.clientHeight) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: Math.max(0, y - lineH * 0.25), behavior: calm ? "auto" : "smooth" });
  }, [cur, lines, lineH]);

  const hold = () => (heldUntil.current = performance.now() + HANDS_OFF_MS);
  const changeZoom = (step: number) => {
    const next = Math.max(0, Math.min(ZOOMS.length - 1, zoom + step));
    setZoom(next);
    try {
      localStorage.setItem("violit-sheet-zoom", String(next));
    } catch {
      /* chế độ riêng tư */
    }
  };
  const tool = "grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-cream/90 transition hover:bg-white/10 disabled:opacity-30 pointer-coarse:h-11 pointer-coarse:w-11";

  return (
    <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${t("pa.sheet")}: ${title}`} className="fixed inset-0 z-50 flex flex-col bg-[#171020] text-cream outline-none">
      <div className="px-safe shrink-0 border-b border-white/10 pt-(--sat)">
        <div className="flex items-center gap-2 px-3 py-2 sm:px-4 short:py-1">
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-base font-bold sm:text-lg">{title}</h2>
            <p className="truncate text-[11px] text-muted tabular-nums">{subtitle}</p>
          </div>
          {badge}
          <button type="button" onClick={() => changeZoom(-1)} disabled={zoom === 0} title={t("pa.zoomOut")} aria-label={t("pa.zoomOut")} className={tool}>
            <Icon name="minus" className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => changeZoom(1)} disabled={zoom === ZOOMS.length - 1} title={t("pa.zoomIn")} aria-label={t("pa.zoomIn")} className={tool}>
            <Icon name="plus" className="h-4 w-4" />
          </button>
          <button type="button" onClick={onClose} title={t("pa.sheetClose")} aria-label={t("pa.sheetClose")} className={tool}>
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="px-safe flex min-h-0 flex-1 flex-col">
        <div ref={box} data-sheet onScroll={look} onTouchMove={hold} onWheel={hold} className="thin-scroll relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 sm:px-5">
          <div className="relative" style={{ height: lines.length * lineH + 12 }}>
            {lines.slice(shown.from, shown.to).map((line, k) => {
              const i = shown.from + k;
              const here = active >= line.note && active < line.note + line.notes;
              return (
                <div key={i} data-line={i} className="absolute inset-x-0" style={{ top: i * lineH + 6 }}>
                  <Line line={line} width={width} top={top} height={lineH - 6} beatsPerBar={beatsPerBar} firstBar={firstBar} active={here ? active - line.note : -1} playhead={i === cur ? playhead : null} marks={marks} onSeekBeat={onSeekBeat} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="px-safe pb-safe shrink-0 border-t border-white/10 bg-[#140e19]">
        <div className="mx-auto flex max-w-4xl flex-col gap-1 px-3 py-2 sm:px-4 short:max-w-none short:flex-row short:items-center short:gap-4 short:py-0.5">{children}</div>
      </div>
    </div>
  );
}
