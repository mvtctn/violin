"use client";
import { useState } from "react";
import { ViolinShape, VIOLIN_PARTS } from "./art/Violin";
import { useT } from "@/lib/i18n-client";

/** Cây violin (SVG chi tiết), có thể bật điểm tương tác để xem tên bộ phận. */
export function ViolinSvg({
  highlight,
  vibrating,
  showHotspots,
  onHover,
  className,
}: {
  highlight?: string | null;
  vibrating?: number | null;
  showHotspots?: boolean;
  onHover?: (id: string | null) => void;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 300 760" className={className} role="img" aria-label="Violin">
      <ViolinShape vibrating={vibrating} />
      {showHotspots &&
        VIOLIN_PARTS.map((p) => {
          const on = highlight === p.id;
          return (
            <g key={p.id} onMouseEnter={() => onHover?.(p.id)} onClick={() => onHover?.(p.id)} style={{ cursor: "pointer" }}>
              <circle cx={p.x} cy={p.y} r={on ? 14 : 9} fill={on ? "#e2b45b" : "#e2b45b66"} stroke="#fff" strokeOpacity=".8" strokeWidth="1.5">
                {!on && <animate attributeName="r" values="7;11;7" dur="2.2s" repeatCount="indefinite" />}
              </circle>
              <circle cx={p.x} cy={p.y} r="3" fill="#fff" />
            </g>
          );
        })}
    </svg>
  );
}

export function ViolinParts() {
  const t = useT();
  const [sel, setSel] = useState<string | null>("bridge");
  const parts = VIOLIN_PARTS.map((p) => ({ id: p.id, name: t(`part.${p.id}.name`), desc: t(`part.${p.id}.desc`) }));
  const part = parts.find((p) => p.id === sel);
  return (
    <div className="grid items-center gap-6 md:grid-cols-[minmax(0,320px)_1fr]">
      <ViolinSvg className="mx-auto h-[480px] w-auto" showHotspots highlight={sel} onHover={setSel} />
      <div>
        <div className="mb-4 flex flex-wrap gap-2">
          {parts.map((p) => (
            <button key={p.id} onClick={() => setSel(p.id)} className={`chip transition ${sel === p.id ? "!bg-gold !text-ink" : "hover:bg-white/15"}`}>
              {p.name.split(" (")[0]}
            </button>
          ))}
        </div>
        {part && (
          <div key={part.id} className="card animate-fade-up p-5">
            <h4 className="font-display text-2xl text-gold">{part.name}</h4>
            <p className="mt-2 leading-relaxed text-cream/85">{part.desc}</p>
          </div>
        )}
      </div>
    </div>
  );
}
