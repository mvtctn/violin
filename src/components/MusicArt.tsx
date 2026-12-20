"use client";
import { useEffect, useState } from "react";
import { fingeringFor, noteName, STRINGS, stringLabel, type Ev } from "@/lib/music";
import { useLang, useT } from "@/lib/i18n-client";
import { BowShape } from "./art/Bow";
import { Violinist } from "./art/Violinist";
import { BowHand, BOW_FINGERS } from "./art/BowHand";

/* ---------------- Khuông nhạc ---------------- */
const LETTERS = "CDEFGAB";
function step(note: string) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(note)!;
  return LETTERS.indexOf(m[1]) + 7 * Number(m[3]);
}
const BOTTOM = 110;
const GAP = 10;
const E4 = 30;

export type StaffNotePos = { cx: number; beat: number; beats: number; noteIdx: number | null };
export type StaffLayout = { width: number; bars: number[]; positions: StaffNotePos[]; totalBeats: number };

export function computeStaffLayout(events: Ev[], beatsPerBar?: number): StaffLayout {
  let x = 70;
  let beatAcc = 0;
  let noteIdx = 0;
  const bars: number[] = [];
  const positions: StaffNotePos[] = [];
  events.forEach((ev, i) => {
    const w = 26 + Math.min(ev.beats, 4) * 16;
    const cx = x + 12;
    positions.push({
      cx,
      beat: beatAcc,
      beats: ev.beats,
      noteIdx: ev.note ? noteIdx++ : null,
    });
    x += w;
    beatAcc += ev.beats;
    if (beatsPerBar && Math.abs(beatAcc % beatsPerBar) < 0.001 && i < events.length - 1) {
      bars.push(x - 4);
    }
  });
  return { width: x + 20, bars, positions, totalBeats: beatAcc };
}

export function beatToStaffX(layout: StaffLayout, beat: number): number {
  const { positions, width } = layout;
  if (positions.length === 0) return 70;
  if (beat <= 0) return positions[0].cx;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const endBeat = p.beat + p.beats;
    if (beat < endBeat) {
      const nextX = i + 1 < positions.length ? positions[i + 1].cx : width - 14;
      const frac = p.beats > 0 ? (beat - p.beat) / p.beats : 0;
      return p.cx + frac * (nextX - p.cx);
    }
  }
  return width - 14;
}

export function staffXToBeat(layout: StaffLayout, svgX: number): number {
  const { positions, totalBeats, width } = layout;
  if (positions.length === 0) return 0;
  if (svgX <= positions[0].cx) return 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    const nextX = i + 1 < positions.length ? positions[i + 1].cx : width - 14;
    if (svgX < nextX) {
      const span = Math.max(1, nextX - p.cx);
      const frac = Math.max(0, Math.min(1, (svgX - p.cx) / span));
      return p.beat + frac * p.beats;
    }
  }
  return totalBeats;
}

export function Staff({
  events,
  active = -1,
  beatsPerBar,
  className,
  playheadBeat,
  onSeekBeat,
  preserveAspectRatio,
}: {
  events: Ev[];
  active?: number;
  beatsPerBar?: number;
  className?: string;
  playheadBeat?: number | null;
  onSeekBeat?: (beat: number) => void;
  preserveAspectRatio?: string;
}) {
  const layout = computeStaffLayout(events, beatsPerBar);
  const { width, bars, positions } = layout;
  const items: React.ReactNode[] = [];
  events.forEach((ev, i) => {
    const pos = positions[i];
    const cx = pos.cx;
    if (!ev.note) {
      items.push(
        <text key={i} x={cx - 6} y={BOTTOM - 14} fontSize="30" fontFamily="'Noto Music'" fill="#cbbfae">
          𝄽
        </text>,
      );
    } else {
      const myIdx = pos.noteIdx!;
      const on = myIdx === active;
      const s = step(ev.note);
      const y = BOTTOM - (s - E4) * (GAP / 2);
      const color = on ? "#e2b45b" : "#f6eddf";
      const hollow = ev.beats >= 2;
      const up = s < 34;
      const ledgers: number[] = [];
      for (let ly = BOTTOM + GAP; ly <= y + 0.1; ly += GAP) ledgers.push(ly);
      for (let ly = BOTTOM - 5 * GAP; ly >= y - 0.1; ly -= GAP) ledgers.push(ly);
      items.push(
        <g
          key={i}
          style={{ transition: "all .18s" }}
          className={onSeekBeat ? "cursor-pointer" : undefined}
          onClick={
            onSeekBeat
              ? (e) => {
                  e.stopPropagation();
                  onSeekBeat(pos.beat);
                }
              : undefined
          }
        >
          {on && <circle cx={cx} cy={y} r="16" fill="#e2b45b" opacity=".2" />}
          {ledgers.map((ly) => (
            <line key={ly} x1={cx - 11} x2={cx + 11} y1={ly} y2={ly} stroke="#cbbfae" strokeWidth="1.2" />
          ))}
          {ev.note.includes("#") && (
            <text x={cx - 22} y={y + 5} fontSize="16" fill={color} fontFamily="'Noto Music', serif">
              ♯
            </text>
          )}
          {ev.note.includes("b") && (
            <text x={cx - 22} y={y + 5} fontSize="16" fill={color} fontFamily="'Noto Music', serif">
              ♭
            </text>
          )}
          <ellipse cx={cx} cy={y} rx="6.6" ry="4.8" transform={`rotate(-20 ${cx} ${y})`} fill={hollow ? "none" : color} stroke={color} strokeWidth={hollow ? 2 : 1} />
          {ev.beats < 4 &&
            (up ? (
              <line x1={cx + 6} x2={cx + 6} y1={y - 1} y2={y - 34} stroke={color} strokeWidth="1.5" />
            ) : (
              <line x1={cx - 6} x2={cx - 6} y1={y + 1} y2={y + 34} stroke={color} strokeWidth="1.5" />
            ))}
          {ev.beats <= 0.5 &&
            (up ? (
              <path d={`M${cx + 6},${y - 34} q 10,8 8,22`} fill="none" stroke={color} strokeWidth="2" />
            ) : (
              <path d={`M${cx - 6},${y + 34} q 10,-8 8,-22`} fill="none" stroke={color} strokeWidth="2" />
            ))}
          {(ev.beats === 1.5 || ev.beats === 3) && <circle cx={cx + 11} cy={y - 2} r="1.8" fill={color} />}
        </g>,
      );
    }
  });
  const playX = playheadBeat != null ? beatToStaffX(layout, playheadBeat) : null;
  return (
    <svg
      viewBox={`0 0 ${width} 160`}
      preserveAspectRatio={preserveAspectRatio}
      className={`${className ?? ""} ${onSeekBeat ? "cursor-pointer select-none" : ""}`}
      style={{ minWidth: Math.min(width, 900) }}
      onClick={
        onSeekBeat
          ? (e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0) return;
              const svgX = ((e.clientX - rect.left) / rect.width) * width;
              onSeekBeat(staffXToBeat(layout, svgX));
            }
          : undefined
      }
    >
      {[0, 1, 2, 3, 4].map((k) => (
        <line key={k} x1="4" x2={width - 6} y1={BOTTOM - k * GAP} y2={BOTTOM - k * GAP} stroke="#cbbfae" strokeOpacity=".7" strokeWidth="1" />
      ))}
      <text x="6" y={BOTTOM - 1} fontSize="62" fontFamily="'Noto Music'" fill="#e2b45b">
        𝄞
      </text>
      {bars.map((bx, bi) => (
        <g key={bx}>
          <line x1={bx} x2={bx} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke="#cbbfae" strokeOpacity={bi % 4 === 3 ? ".95" : ".55"} strokeWidth={bi % 4 === 3 ? 1.5 : 1} />
          <text x={bx + 4} y={BOTTOM - 4 * GAP - 8} fontSize="9" fill="#b8ab9b" fillOpacity=".7">
            {bi + 2}
          </text>
        </g>
      ))}
      <line x1={width - 10} x2={width - 10} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke="#cbbfae" strokeWidth="1" />
      <line x1={width - 6} x2={width - 6} y1={BOTTOM} y2={BOTTOM - 4 * GAP} stroke="#cbbfae" strokeWidth="3" />
      {playX !== null && (
        <g pointerEvents="none">
          <line x1={playX} x2={playX} y1={24} y2={138} stroke="#e2b45b" strokeWidth="2" strokeOpacity="0.9" />
          <polygon points={`${playX - 4},22 ${playX + 4},22 ${playX},29`} fill="#e2b45b" />
        </g>
      )}
      {items}
    </svg>
  );
}

/* ---------------- Bàn phím (fingerboard) ---------------- */
const posX = (off: number) => 70 + 1150 * (1 - Math.pow(2, -off / 12));

export function Fingerboard({ note, showMap, className }: { note?: string | null; showMap?: boolean; className?: string }) {
  const f = note ? fingeringFor(note) : null;
  const t = useT();
  const lang = useLang();
  const rows = [3, 2, 1, 0]; // Mi trên cùng
  const rowY = (s: number) => 34 + rows.indexOf(s) * 30;
  return (
    <svg viewBox="0 0 520 150" className={className}>
      <defs>
        <linearGradient id="fb" x1="0" x2="1">
          <stop offset="0" stopColor="#1a1512" />
          <stop offset="1" stopColor="#0b0806" />
        </linearGradient>
      </defs>
      <path d="M60,14 L515,6 L515,144 L60,136 Z" fill="url(#fb)" stroke="#3b2e24" />
      <rect x="54" y="12" width="8" height="126" rx="2" fill="#efe6d2" />
      {/* Băng dán vị trí ngón */}
      {[2, 4, 5].map((o, i) => (
        <g key={o}>
          <line x1={posX(o)} x2={posX(o)} y1="14" y2="136" stroke="#e2b45b" strokeOpacity=".35" strokeWidth="3" strokeDasharray="1 0" />
          <text x={posX(o)} y="148" fontSize="9" fill="#b8ab9b" textAnchor="middle">
            {t("m.finger", { n: i + 1 })}
          </text>
        </g>
      ))}
      {STRINGS.map((s, i) => (
        <g key={s.id}>
          <line x1="58" x2="515" y1={rowY(i)} y2={rowY(i)} stroke={s.color} strokeWidth={3 - i * 0.5} strokeOpacity=".9" />
          <text x="17" y={rowY(i) + 4} fontSize="11" fill={s.color} fontWeight="700" textAnchor="middle">
            {stringLabel(i, lang)}
          </text>
        </g>
      ))}
      {showMap &&
        STRINGS.map((s, i) =>
          [0, 2, 4, 5].map((o) => {
            const midi = ["G3", "D4", "A4", "E5"][i];
            const names =
              lang === "en"
                ? { G3: ["G", "", "A", "", "B", "C"], D4: ["D", "", "E", "", "F♯", "G"], A4: ["A", "", "B", "", "C♯", "D"], E5: ["E", "", "F♯", "", "G♯", "A"] }[midi]!
                : { G3: ["Sol", "", "La", "", "Si", "Đô"], D4: ["Rê", "", "Mi", "", "Fa#", "Sol"], A4: ["La", "", "Si", "", "Đô#", "Rê"], E5: ["Mi", "", "Fa#", "", "Sol#", "La"] }[midi]!;
            const x = o === 0 ? 44 : posX(o);
            return (
              <text key={`${i}-${o}`} x={x} y={rowY(i) - 6} fontSize="9" fill="#cbbfae" textAnchor="middle">
                {o === 0 ? "" : names[o]}
              </text>
            );
          }),
        )}
      {f && (
        <g key={note} className="animate-pop" style={{ transformOrigin: `${f.offset === 0 ? 44 : posX(f.offset)}px ${rowY(f.string)}px` }}>
          {f.offset === 0 ? (
            <circle cx="44" cy={rowY(f.string)} r="8" fill="none" stroke={STRINGS[f.string].color} strokeWidth="3" />
          ) : (
            <>
              <circle cx={posX(f.offset)} cy={rowY(f.string)} r="13" fill={STRINGS[f.string].color} opacity=".3" />
              <circle cx={posX(f.offset)} cy={rowY(f.string)} r="10" fill={STRINGS[f.string].color} />
              <text x={posX(f.offset)} y={rowY(f.string) + 4} fontSize="12" fontWeight="800" fill="#0f0b12" textAnchor="middle">
                {f.finger}
              </text>
            </>
          )}
        </g>
      )}
    </svg>
  );
}

export function NoteBadge({ note }: { note: string }) {
  const lang = useLang();
  const t = useT();
  const f = fingeringFor(note);
  return (
    <span className="chip">
      <b className="text-gold">{noteName(note, lang)}</b>
      <span className="text-muted">
        {note}
        {f ? ` · ${t("m.string", { s: stringLabel(f.string, lang) })} · ${f.finger === 0 ? t("m.open") : t("m.finger", { n: f.finger })}` : ""}
      </span>
    </span>
  );
}

/* ---------------- Hoạt hình kéo vĩ (nhìn từ góc người chơi) ---------------- */
export function BowAnimation({ pattern, playing, beat }: { pattern: ("down" | "up")[]; playing: boolean; beat: number }) {
  const t = useT();
  const dir = pattern[beat % pattern.length];
  const [atTip, setAtTip] = useState(false);
  useEffect(() => {
    setAtTip(dir === "down");
  }, [beat, dir]);
  // Vĩ (0..1000, mũi bên trái) thu nhỏ 0.55; điểm tiếp xúc tại x=300.
  const S = 0.55;
  const tx = playing ? (atTip ? 300 - 90 * S : 300 - 800 * S) : 300 - 450 * S;
  const strings = [268, 288, 312, 332];
  return (
    <div className="relative overflow-hidden rounded-2xl">
      <svg viewBox="0 0 600 240" className="w-full">
        <defs>
          <radialGradient id="ba-var" cx="50%" cy="60%" r="75%">
            <stop offset="0" stopColor="#c8742f" />
            <stop offset=".55" stopColor="#8d3f16" />
            <stop offset="1" stopColor="#3d1608" />
          </radialGradient>
          <linearGradient id="ba-eb" x1="0" x2="1">
            <stop offset="0" stopColor="#060404" />
            <stop offset=".5" stopColor="#2a2220" />
            <stop offset="1" stopColor="#060404" />
          </linearGradient>
          <linearGradient id="ba-br" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#f4e2bb" />
            <stop offset="1" stopColor="#c9a46a" />
          </linearGradient>
          <linearGradient id="ba-str" x1="0" x2="1">
            <stop offset="0" stopColor="#8a8478" />
            <stop offset=".5" stopColor="#f5efe2" />
            <stop offset="1" stopColor="#8a8478" />
          </linearGradient>
        </defs>
        {/* Mặt đàn */}
        <path d="M140,0 C110,70 110,170 150,240 L450,240 C490,170 490,70 460,0 Z" fill="url(#ba-var)" />
        <path d="M140,0 C110,70 110,170 150,240" stroke="#e8c98f" strokeOpacity=".35" strokeWidth="2" fill="none" />
        <path d="M460,0 C490,70 490,170 450,240" stroke="#e8c98f" strokeOpacity=".35" strokeWidth="2" fill="none" />
        {/* f-holes */}
        <path d="M200,150 c-12,8 -4,22 6,16 c4,24 -10,40 -4,58" stroke="#140804" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M400,150 c12,8 4,22 -6,16 c-4,24 10,40 4,58" stroke="#140804" strokeWidth="4" fill="none" strokeLinecap="round" />
        {/* Cuối bàn phím */}
        <path d="M245,0 L355,0 L350,70 Q300,78 250,70 Z" fill="url(#ba-eb)" />
        {/* Ngựa đàn */}
        <path d="M240,182 Q300,160 360,182 L362,196 L238,196 Z" fill="url(#ba-br)" stroke="#8c6a3c" strokeWidth="1" />
        <text x="300" y="214" fontSize="11" fill="#f3e6cf" fillOpacity=".75" textAnchor="middle">{t("m.bridge")}</text>
        {/* Dây */}
        {strings.map((x, i) => (
          <g key={i}>
            <line x1={x + 1.5} x2={x + 1.5} y1="0" y2="240" stroke="#000" strokeOpacity=".35" strokeWidth={2.6 - i * 0.35} />
            <line x1={x} x2={x} y1="0" y2="240" stroke="url(#ba-str)" strokeWidth={2.4 - i * 0.35} className={playing && i === 2 ? "animate-pulse" : ""} />
          </g>
        ))}
        {/* Vĩ */}
        <g style={{ transform: `translate(${tx}px, 108px) scale(${S})`, transition: playing ? "transform .9s linear" : "transform .4s ease" }}>
          <g transform="translate(0 -18)">
            <BowShape id="ba-bow" />
          </g>
        </g>
        {/* Mũi tên hướng */}
        <g opacity={playing ? 1 : 0.45}>
          <path d={dir === "down" ? "M220,40 L380,40 M368,31 L380,40 L368,49" : "M380,40 L220,40 M232,31 L220,40 L232,49"} stroke="#ffd58a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>
      </svg>
      <div className="flex items-center justify-center gap-3 py-2">
        <span className="text-3xl text-gold" style={{ fontFamily: "'Noto Music', serif" }}>{dir === "down" ? "⊓" : "V"}</span>
        <span className="text-sm text-cream/85">{dir === "down" ? t("m.down") : t("m.up")}</span>
      </div>
    </div>
  );
}

/* ---------------- Tư thế ---------------- */
export function PostureArt() {
  const t = useT();
  const n = 7;
  const [done, setDone] = useState<boolean[]>(Array(n).fill(false));
  const [active, setActive] = useState<number | null>(null);
  const labels = Array.from({ length: n }, (_, i) => t(`postl.${i}`));
  return (
    <div className="grid items-center gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-[#1c1420] to-[#0f0b12] ring-1 ring-white/10">
        <Violinist active={active} labels={labels} className="w-full" />
      </div>
      <ul className="space-y-2" onMouseLeave={() => setActive(null)}>
        {labels.map((_, i) => (
          <li key={i}>
            <button
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => {
                setActive(i);
                setDone((d) => d.map((v, j) => (j === i ? !v : v)));
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left transition ${done[i] ? "bg-teal/20" : active === i ? "bg-gold/15 ring-1 ring-gold/40" : "bg-white/5 hover:bg-white/10"}`}
            >
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm ${done[i] ? "bg-teal text-ink" : "border border-white/30"}`}>{done[i] ? "✓" : i + 1}</span>
              {t(`post.${i}`)}
            </button>
          </li>
        ))}
        <li className="pt-1 text-sm text-muted">{t("m.mirror")}</li>
      </ul>
    </div>
  );
}

/* ---------------- Cách cầm vĩ ---------------- */
export function BowHoldArt() {
  const t = useT();
  const [sel, setSel] = useState(0);
  const fingers = BOW_FINGERS.map((_, i) => {
    const [name, desc] = t(`bh.${i}`).split("|");
    return { name, desc };
  });
  return (
    <div className="grid items-center gap-6 lg:grid-cols-[1.3fr_1fr]">
      <div className="overflow-hidden rounded-2xl bg-gradient-to-b from-[#1c1420] to-[#0f0b12] ring-1 ring-white/10">
        <BowHand active={sel} onPick={setSel} tipLabel={t("m.toTip")} className="w-full" />
      </div>
      <div className="space-y-2">
        {fingers.map((f, i) => (
          <button key={i} onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} className={`flex w-full gap-3 rounded-xl px-4 py-2 text-left transition ${sel === i ? "bg-gold/15 ring-1 ring-gold/50" : "bg-white/5"}`}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${sel === i ? "bg-gold text-ink" : "bg-[#c55d8a] text-ink"}`}>{i + 1}</span>
            <b className="w-16 shrink-0 text-gold">{f.name}</b>
            <span className="text-cream/85">{f.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Trường độ ---------------- */
export function NoteValues() {
  const t = useT();
  const vals = [
    { n: t("m.whole"), b: 4, ev: { note: "B4", beats: 4 } },
    { n: t("m.half"), b: 2, ev: { note: "B4", beats: 2 } },
    { n: t("m.quarter"), b: 1, ev: { note: "B4", beats: 1 } },
    { n: t("m.eighth"), b: 0.5, ev: { note: "B4", beats: 0.5 } },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {vals.map((v) => (
        <div key={v.n} className="card p-4 text-center">
          <Staff events={[v.ev]} className="mx-auto h-24 w-full" />
          <div className="font-semibold">{v.n}</div>
          <div className="mt-2 flex h-3 gap-0.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className={`flex-1 rounded-sm ${i < v.b * 2 ? "bg-gold" : "bg-white/10"}`} />
            ))}
          </div>
          <div className="mt-1 text-sm text-muted">{t("m.beats", { n: v.b })}</div>
        </div>
      ))}
    </div>
  );
}
