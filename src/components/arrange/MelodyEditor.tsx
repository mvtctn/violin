"use client";
import { useEffect, useMemo, useRef } from "react";
import { useTheme } from "@/lib/theme-client";
import { spellMidi } from "@/lib/arrange/harmony";
import { VIOLIN_HIGH, VIOLIN_LOW, type ArrangeDoc, type MelodyNote } from "@/lib/arrange/types";

const PX = 30;
const ROW = 13;
const LABEL = 40;

/** Cuộn đàn (piano roll) để xem và sửa giai điệu. Chọn nốt bằng chạm hoặc phím Tab; mũi tên để sửa. */
export function MelodyEditor({
  doc,
  bars,
  selected,
  onSelect,
  onEdit,
  en,
}: {
  doc: ArrangeDoc;
  bars: number;
  selected: number | null;
  onSelect: (i: number | null) => void;
  onEdit: (change: (n: MelodyNote) => MelodyNote | null) => void;
  en: boolean;
}) {
  const light = useTheme().theme === "light";
  const wrap = useRef<HTMLDivElement>(null);
  const B = doc.beatsPerBar;
  const { lo, hi } = useMemo(() => {
    const ms = doc.notes.map((n) => n.m);
    return { lo: Math.max(VIOLIN_LOW - 1, Math.min(...ms) - 3), hi: Math.min(VIOLIN_HIGH + 1, Math.max(...ms) + 3) };
  }, [doc.notes]);
  const width = LABEL + bars * B * PX + 8;
  const height = (hi - lo + 1) * ROW + 20;
  const y = (m: number) => 18 + (hi - m) * ROW;
  const line = light ? "#1F1727" : "#F6EDDF";
  const black = new Set([1, 3, 6, 8, 10]);

  useEffect(() => {
    const el = wrap.current;
    const n = selected === null ? null : doc.notes[selected];
    if (!el || !n) return;
    const x = LABEL + n.s * PX;
    if (x < el.scrollLeft + LABEL || x > el.scrollLeft + el.clientWidth - 60) el.scrollTo({ left: Math.max(0, x - el.clientWidth / 3), behavior: "smooth" });
  }, [selected, doc.notes]);

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 12 : 1;
    if (e.key === "ArrowUp") onEdit((n) => ({ ...n, m: n.m + step }));
    else if (e.key === "ArrowDown") onEdit((n) => ({ ...n, m: n.m - step }));
    else if (e.key === "ArrowRight") onEdit((n) => ({ ...n, d: n.d + 0.25 }));
    else if (e.key === "ArrowLeft") onEdit((n) => ({ ...n, d: n.d - 0.25 }));
    else if (e.key === "Delete" || e.key === "Backspace") onEdit(() => null);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={wrap} className="thin-scroll overflow-x-auto rounded-xl border border-white/10 bg-black/20">
      <svg width={width} height={height} role="group" aria-label={en ? "Melody notes" : "Các nốt giai điệu"} onClick={() => onSelect(null)} className="block select-none">
        {Array.from({ length: hi - lo + 1 }, (_, k) => hi - k).map((m) => (
          <g key={m}>
            <rect x={LABEL} y={y(m)} width={width - LABEL} height={ROW} fill={line} opacity={black.has(m % 12) ? 0.07 : 0.02} />
            {!black.has(m % 12) && (
              <text x={LABEL - 6} y={y(m) + ROW - 3} fontSize="10" textAnchor="end" fill={line} opacity={0.65}>
                {spellMidi(m, doc.key)}
              </text>
            )}
          </g>
        ))}
        {Array.from({ length: bars * B + 1 }, (_, b) => (
          <g key={b}>
            <line x1={LABEL + b * PX} x2={LABEL + b * PX} y1={b % B ? 18 : 4} y2={height} stroke={line} strokeOpacity={b % B ? 0.12 : 0.45} />
            {b % B === 0 && b < bars * B && (
              <text x={LABEL + b * PX + 4} y={13} fontSize="10" fill={line} opacity={0.75}>
                {b / B + 1}
              </text>
            )}
          </g>
        ))}
        {doc.notes.map((n, i) => {
          const on = i === selected;
          const name = spellMidi(n.m, doc.key);
          const w = Math.max(8, n.d * PX - 2);
          return (
            <g
              key={`${n.s}`}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={en ? `${name}, ${n.d} beats, bar ${Math.floor(n.s / B) + 1}` : `${name}, ${n.d} phách, ô ${Math.floor(n.s / B) + 1}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(i);
              }}
              onFocus={() => onSelect(i)}
              onKeyDown={onKey}
              className="cursor-pointer outline-none"
            >
              {/* Vùng chạm rộng hơn hình nốt để dễ bấm trên điện thoại */}
              <rect x={LABEL + n.s * PX} y={y(n.m) - 8} width={w} height={ROW + 16} fill="transparent" />
              <rect
                x={LABEL + n.s * PX + 1}
                y={y(n.m) + 0.5}
                width={w}
                height={ROW - 1}
                rx={3}
                fill={on ? "var(--color-rose)" : "var(--color-gold)"}
                stroke={on ? line : "none"}
                strokeWidth={1.5}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
