"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Playhead } from "@/lib/audio/playhead";
import type { Ev } from "@/lib/music";
import { useTheme } from "@/lib/theme-client";
import { beatToStaffX, BOTTOM, drawStaffEvent, frameLayout, GAP, STAFF_FOOT, staffColors, staffScale, staffXToBeat } from "./draw";

/** Khuông nhạc dài được vẽ theo từng khúc rộng ngần này (đơn vị viewBox). */
const STAFF_CHUNK = 2000;

/**
 * Đoạn khuông nhạc cần vẽ. Bài dài có tới 3000 nốt trên một khuông rộng 70.000 đơn vị, vẽ hết thì trang giật:
 * chỉ vẽ phần đang thấy trong khung cuộn cùng khoảng đệm hai bên. Khuông ngắn thì vẽ hết.
 */
function useStaffWindow(width: number) {
  const ref = useRef<SVGSVGElement>(null);
  const [range, setRange] = useState({ from: 0, to: 2 * STAFF_CHUNK });
  const long = width > 2 * STAFF_CHUNK;
  useEffect(() => {
    const svg = ref.current;
    if (!long || !svg) return;
    let box: HTMLElement | null = svg.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowX)) box = box.parentElement;
    const update = () => {
      const r = svg.getBoundingClientRect();
      if (r.width <= 0) return;
      const view = box?.getBoundingClientRect() ?? { left: 0, right: window.innerWidth };
      const unit = width / r.width;
      const from = Math.floor(((view.left - r.left) * unit) / STAFF_CHUNK - 0.5) * STAFF_CHUNK;
      const to = Math.ceil(((view.right - r.left) * unit) / STAFF_CHUNK + 0.5) * STAFF_CHUNK;
      setRange((v) => (v.from === from && v.to === to ? v : { from, to }));
    };
    update();
    box?.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(svg);
    if (box) ro.observe(box);
    return () => {
      box?.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [long, width]);
  return { ref, from: long ? range.from : -Infinity, to: long ? range.to : Infinity };
}

export function Staff({
  events,
  active = -1,
  beatsPerBar,
  className,
  playhead,
  onSeekBeat,
  preserveAspectRatio = "xMinYMid meet",
  marks,
  firstBar = 1,
  frame,
}: {
  /** Một dòng trong khung lớn: bề rộng khung, mép trên, và có phải dòng cuối bài không. */
  frame?: { width: number; top: number; last: boolean };
  /** Màu và ký hiệu chấm của từng nốt (theo thứ tự nốt, không tính dấu lặng). */
  marks?: ({ color: string; sign: string } | null)[];
  /** Số của ô nhịp đầu tiên, khi chỉ hiện một đoạn. */
  firstBar?: number;
  events: Ev[];
  active?: number;
  beatsPerBar?: number;
  className?: string;
  /** Con trỏ chạy theo nhạc; tự vẽ ở mỗi khung hình, không vẽ lại khuông. */
  playhead?: Playhead | null;
  onSeekBeat?: (beat: number) => void;
  preserveAspectRatio?: string;
}) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { staff: staffColor, barNum: barNumColor, gold: goldColor } = staffColors(isLight);

  const layout = useMemo(() => frameLayout(events, beatsPerBar, frame), [events, beatsPerBar, frame]);
  const { width, bars, positions } = layout;
  const drawEvent = (ev: Ev, i: number, on: boolean) => drawStaffEvent(ev, i, on, { layout, marks, isLight, onSeekBeat });
  // Con trỏ và nốt đang chơi vẽ chồng lên trên, để không phải vẽ lại cả khuông ở mỗi khung hình
  const { ref: svgRef, from, to } = useStaffWindow(width);
  const items = useMemo(
    () => events.map((ev, i) => (positions[i].cx >= from && positions[i].cx <= to ? drawEvent(ev, i, false) : null)),
    [events, positions, marks, isLight, onSeekBeat, from, to], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const activeAt = active >= 0 ? positions.findIndex((p) => p.noteIdx === active) : -1;
  const barLines = useMemo(
    () =>
      bars.map((bx, bi) => bx < from || bx > to ? null : (
        <g key={bx}>
          <line x1={bx} x2={bx} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke={staffColor} strokeOpacity={bi % 4 === 3 ? ".95" : isLight ? ".7" : ".55"} strokeWidth={bi % 4 === 3 ? 1.5 : 1} />
          {!frame && (
            <text x={bx + 4} y={BOTTOM - 4 * GAP - 8} fontSize="9" fill={barNumColor} fillOpacity={isLight ? ".9" : ".7"}>
              {bi + 1 + firstBar}
            </text>
          )}
        </g>
      )),
    [bars, staffColor, barNumColor, isLight, firstBar, frame, from, to],
  );
  const headRef = useRef<SVGGElement>(null);
  const top = frame?.top ?? 0;
  useLayoutEffect(() => {
    if (!playhead) return;
    const draw = () => headRef.current?.setAttribute("transform", `translate(${beatToStaffX(layout, playhead.get()).toFixed(1)} 0)`);
    draw();
    return playhead.subscribe(draw);
  }, [playhead, layout]);
  return (
    <svg
      ref={svgRef}
      viewBox={frame ? `0 ${top} ${frame.width} ${STAFF_FOOT - top}` : `0 0 ${width} 160`}
      preserveAspectRatio={preserveAspectRatio}
      className={`${className ?? ""} ${onSeekBeat ? "cursor-pointer select-none" : ""}`}
      style={frame ? undefined : { minWidth: Math.min(width, 900) }}
      onClick={
        onSeekBeat
          ? (e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0) return;
              onSeekBeat(staffXToBeat(layout, (e.clientX - rect.left) / (frame ? rect.width / frame.width : staffScale(e.currentTarget, width))));
            }
          : undefined
      }
    >
      {[0, 1, 2, 3, 4].map((k) => (
        <line key={k} x1="4" x2={width - 6} y1={BOTTOM - k * GAP} y2={BOTTOM - k * GAP} stroke={staffColor} strokeOpacity={isLight ? ".85" : ".7"} strokeWidth="1" />
      ))}
      <text x="6" y={BOTTOM - 1} fontSize="62" fontFamily="'Noto Music'" fill={goldColor}>
        𝄞
      </text>
      {barLines}
      {frame && (
        <text x="58" y={BOTTOM - 4 * GAP - 8} fontSize="9" fill={barNumColor} fillOpacity={isLight ? ".9" : ".7"}>
          {firstBar}
        </text>
      )}
      {(!frame || frame.last) && <line x1={width - 10} x2={width - 10} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke={staffColor} strokeWidth="1" />}
      <line x1={width - 6} x2={width - 6} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke={staffColor} strokeWidth={!frame || frame.last ? 3 : 1} />
      {playhead && (
        <g ref={headRef} pointerEvents="none">
          <line x1={0} x2={0} y1={Math.max(24, top + 3)} y2={138} stroke={goldColor} strokeWidth="2" strokeOpacity="0.9" />
          <polygon points="-4,0 4,0 0,7" transform={`translate(0 ${Math.max(22, top + 1)})`} fill={goldColor} />
        </g>
      )}
      {items}
      {activeAt >= 0 && drawEvent(events[activeAt], activeAt, true)}
    </svg>
  );
}
