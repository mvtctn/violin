"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Icon } from "@/components/art/Icons";

const STRINGS_INFO = [
  { note: "G3", labelVi: "Dây Sol (G3)", labelEn: "G String (G3)", hz: "196 Hz", color: "#c55d8a", w: "4px" },
  { note: "D4", labelVi: "Dây Rê (D4)", labelEn: "D String (D4)", hz: "294 Hz", color: "#e2b45b", w: "3.2px" },
  { note: "A4", labelVi: "Dây La (A4)", labelEn: "A String (A4)", hz: "440 Hz", color: "#5fb3a1", w: "2.4px" },
  { note: "E5", labelVi: "Dây Mi (E5)", labelEn: "E String (E5)", hz: "659 Hz", color: "#f6eddf", w: "1.8px" },
];

/** Bàn phím 4 dây buông G-D-A-E tương tác — tải âm thanh lười khi bấm. */
export function OpenStringsDemo({ en }: { en: boolean }) {
  const [active, setActive] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  async function pluck(note: string) {
    stopRef.current?.();
    setActive(note);
    try {
      const { referenceTone } = await import("@/lib/audio/engine");
      stopRef.current = referenceTone(note, 2.0);
    } catch {}
    window.setTimeout(() => setActive((cur) => (cur === note ? null : cur)), 1600);
  }

  return (
    <div className="card p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-bold">
            {en ? "Try the 4 Open Strings" : "Chạm thử 4 dây đàn"}
          </h2>
          <p className="mt-1.5 max-w-xl text-sm text-muted">
            {en
              ? "Click any string below to hear its exact concert pitch (A4 = 440 Hz). Audio loads only when you tap."
              : "Bấm vào từng dây bên dưới để nghe đúng cao độ chuẩn (La A4 = 440 Hz). Âm thanh chỉ tải khi bạn bấm."}
          </p>
        </div>
        <Link href="/len-day-violin" className="btn btn-ghost !py-2 text-xs">
          <Icon name="tuner" className="h-4 w-4 text-teal" />
          {en ? "Open full YIN tuner" : "Mở Tuner YIN đầy đủ"}
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STRINGS_INFO.map((s) => {
          const isOn = active === s.note;
          return (
            <button
              key={s.note}
              type="button"
              onClick={() => pluck(s.note)}
              className={`string-vib group relative flex flex-col items-center overflow-hidden rounded-2xl border p-5 text-center transition ${
                isOn ? "border-gold bg-gold/15 shadow-lg shadow-gold/15" : "border-white/10 bg-[#140e19] hover:border-gold/40"
              }`}
            >
              <div className="mb-4 h-20 rounded-full transition-transform duration-150 group-hover:scale-x-125" style={{ width: s.w, background: s.color, boxShadow: isOn ? `0 0 18px ${s.color}` : undefined }} />
              <div className="font-display text-2xl font-bold text-cream">{s.note}</div>
              <div className="text-xs text-muted">{en ? s.labelEn : s.labelVi}</div>
              <div className="mt-1 font-mono text-[11px] text-gold">{s.hz}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
