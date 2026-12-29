"use client";
import { useEffect, useState } from "react";
import { fingeringFor, noteName, STRINGS, stringLabel } from "@/lib/music";
import { useLang, useT } from "@/lib/i18n-client";
import { useTheme } from "@/lib/theme-client";
import { Staff } from "./staff/Staff";
import { BowShape } from "./art/Bow";
import { Violinist } from "./art/Violinist";
import { BowHand, BOW_FINGERS } from "./art/BowHand";

/* ---------------- Khuông nhạc ---------------- */
export { beatToStaffX, computeStaffLayout, STAFF_FOOT, staffScale, staffTop, staffXToBeat, type StaffLayout, type StaffNotePos } from "./staff/draw";
export { Staff };

/* ---------------- Bàn phím (fingerboard) ---------------- */
// viewBox 900×260, tỉ lệ bán cung thật theo chiều dài dây. Nốt trên E6 thì thu nhỏ để thấy tới E7 (off 24)
const FB_NUT_X = 96;
const FB_SCALE_LEN = 1480;
const FB_SCALE_LEN_HIGH = 1030;
const fbX = (off: number, high: boolean) =>
  FB_NUT_X + (high ? FB_SCALE_LEN_HIGH : FB_SCALE_LEN) * (1 - Math.pow(2, -Math.min(high ? 24 : 12, Math.max(0, off)) / 12));

export function Fingerboard({
  note,
  nextNote,
  showMap,
  showNames,
  size = "lg",
  highlightString = true,
  className,
}: {
  note?: string | null;
  nextNote?: string | null;
  showMap?: boolean;
  showNames?: boolean;
  size?: "sm" | "lg";
  highlightString?: boolean;
  className?: string;
}) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const lightStringColors = ["#8C621B", "#A63A69", "#1D7A69", "#1F1727"];
  const f = note ? fingeringFor(note) : null;
  const nf = nextNote ? fingeringFor(nextNote) : null;
  const lang = useLang();
  const en = lang === "en";
  const rows = [3, 2, 1, 0]; // Mi trên cùng
  const rowY = (s: number) => 56 + rows.indexOf(s) * 52;
  const isLg = size === "lg";
  const rDot = isLg ? 20 : 17;
  const high = Math.max(f?.offset ?? 0, nf?.offset ?? 0) > 12;
  const posX = (off: number) => fbX(off, high);
  const position = Math.max(f?.position ?? 1, nf?.position ?? 1);
  const pos = en ? "P" : "T";
  const tapes = high
    ? [
        { off: 2, label: "1" },
        { off: 4, label: "2" },
        { off: 5, label: "3" },
        { off: 7, label: "4" },
        { off: 12, label: `${pos}7·1`, faint: true },
        { off: 17, label: `${pos}7·4`, faint: true },
        { off: 24, label: `${pos}11·4`, faint: true },
      ]
    : position === 3
    ? [
        { off: 2, label: "1" },
        { off: 4, label: "2" },
        { off: 5, label: "3" },
        { off: 7, label: "4" },
        { off: 8, label: en ? "P3·3" : "T3·3", faint: true },
        { off: 10, label: en ? "P3·4" : "T3·4", faint: true },
      ]
    : [
        { off: 2, label: "1" },
        { off: 4, label: "2" },
        { off: 5, label: "3" },
        { off: 7, label: "4" },
      ];

  const dotX = (fi: NonNullable<typeof f>) => (fi.offset === 0 ? 74 : posX(fi.offset));
  const noteLabelShort = (n: string) => noteName(n, lang).replace(/\d+$/, "");

  return (
    <svg
      viewBox="0 0 900 260"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role="img"
      aria-label={note ? `${note} fingerboard` : "Violin fingerboard"}
    >
      {/* Mặt cần đàn gỗ mun phẳng theo thương hiệu (không gradient) */}
      <path d="M98,28 L890,14 L890,246 L98,232 Z" fill="#1E1824" stroke="#2A1B37" strokeWidth="3" />
      {/* Khúc chặn dây (nut) màu kem */}
      <rect x="88" y="25" width="12" height="210" rx="3" fill="#F6EDDF" stroke={isLight ? "#B8A690" : "none"} strokeWidth={isLight ? 1.5 : 0} />

      {/* Nhãn thế bấm cao nếu cần */}
      {position > 1 && (
        <g>
          <rect x={posX(position === 3 ? 5 : position === 7 ? 12 : 19) - 34} y="2" width="68" height="20" rx="10" fill="#CFA55B" />
          <text x={posX(position === 3 ? 5 : position === 7 ? 12 : 19)} y="16" fontSize="12" fontWeight="800" fill="#171020" textAnchor="middle">
            {en ? `Pos ${position}` : `Thế ${position}`}
          </text>
        </g>
      )}

      {/* Băng đánh dấu vị trí ngón (màu đồng phẳng #CFA55B) */}
      {tapes.map((tp) => {
        const tx = posX(tp.off);
        if (tx > 875) return null;
        return (
          <g key={tp.off}>
            <line
              x1={tx}
              x2={tx}
              y1="28"
              y2="232"
              stroke="#CFA55B"
              strokeOpacity={tp.faint ? 0.28 : 0.5}
              strokeWidth={tp.faint ? 2 : 3}
              strokeDasharray={tp.faint ? "6 4" : undefined}
            />
            <text x={tx} y="254" fontSize="14" fontWeight="700" fill={isLight ? "#7B5614" : "#EED9A4"} fillOpacity={tp.faint ? 0.75 : 0.95} textAnchor="middle">
              {tp.label}
            </text>
          </g>
        );
      })}

      {/* 4 dây đàn màu phẳng thân thiện người mù màu */}
      {STRINGS.map((s, i) => {
        const isActive = f?.string === i;
        const dimmed = highlightString && f && !isActive;
        const baseW = 5.5 - i * 1.05;
        return (
          <g key={s.id} opacity={dimmed ? 0.45 : 1}>
            <line
              x1="92"
              x2="890"
              y1={rowY(i)}
              y2={rowY(i)}
              stroke={s.color}
              strokeWidth={isActive ? baseW + 1.8 : baseW}
              strokeLinecap="round"
            />
            <text x="34" y={rowY(i) + 6} fontSize="18" fill={isLight ? lightStringColors[i] : s.color} fontWeight="800" textAnchor="middle">
              {stringLabel(i, lang)}
            </text>
          </g>
        );
      })}

      {/* Bản đồ nốt (tuỳ chọn) */}
      {showMap &&
        STRINGS.map((s, i) =>
          [2, 4, 5, 7].map((o) => {
            const open = ["G3", "D4", "A4", "E5"][i];
            const names =
              lang === "en"
                ? {
                    G3: { 2: "A", 4: "B", 5: "C", 7: "D" },
                    D4: { 2: "E", 4: "F♯", 5: "G", 7: "A" },
                    A4: { 2: "B", 4: "C♯", 5: "D", 7: "E" },
                    E5: { 2: "F♯", 4: "G♯", 5: "A", 7: "B" },
                  }[open]!
                : {
                    G3: { 2: "La", 4: "Si", 5: "Đô", 7: "Rê" },
                    D4: { 2: "Mi", 4: "Fa#", 5: "Sol", 7: "La" },
                    A4: { 2: "Si", 4: "Đô#", 5: "Rê", 7: "Mi" },
                    E5: { 2: "Fa#", 4: "Sol#", 5: "La", 7: "Si" },
                  }[open]!;
            return (
              <text key={`${i}-${o}`} x={posX(o)} y={rowY(i) - 10} fontSize="13" fontWeight="600" fill="#F6EDDF" fillOpacity="0.7" textAnchor="middle">
                {names[o as 2 | 4 | 5 | 7]}
              </text>
            );
          }),
        )}

      {/* Nốt kế tiếp (vòng rỗng nét đứt để chuẩn bị ngón trước) */}
      {nf && (!f || nf.string !== f.string || nf.offset !== f.offset) && (
        <g opacity="0.6" pointerEvents="none">
          <circle
            cx={dotX(nf)}
            cy={rowY(nf.string)}
            r={rDot - 2}
            fill="#171020"
            stroke={STRINGS[nf.string].color}
            strokeWidth="3"
            strokeDasharray="6 4"
          />
          <text x={dotX(nf)} y={rowY(nf.string) + 6} fontSize="16" fontWeight="800" fill={STRINGS[nf.string].color} textAnchor="middle">
            {nf.finger}
          </text>
        </g>
      )}

      {/* Nhãn ngoài phạm vi nếu nốt cao hơn E7 */}
      {note && !f && (
        <g>
          <rect x="350" y="108" width="200" height="44" rx="22" fill="#2A1B37" stroke="#C55D8A" strokeWidth="2.5" />
          <text x="450" y="136" fontSize="16" fontWeight="700" fill="#F6EDDF" textAnchor="middle">
            {en ? "Out of range" : "Ngoài phạm vi"}
          </text>
        </g>
      )}

      {/* Nốt đang chơi */}
      {f && (
        <g key={note ?? "cur"} className="animate-pop" style={{ transformOrigin: `${dotX(f)}px ${rowY(f.string)}px` }}>
          {f.offset === 0 ? (
            <>
              <circle cx={dotX(f)} cy={rowY(f.string)} r={rDot - 2} fill="#171020" stroke={STRINGS[f.string].color} strokeWidth="4.5" />
              <text x={dotX(f)} y={rowY(f.string) + 7} fontSize="20" fontWeight="800" fill={STRINGS[f.string].color} textAnchor="middle">
                0
              </text>
            </>
          ) : (
            <>
              <circle cx={dotX(f)} cy={rowY(f.string)} r={rDot + 6} fill={STRINGS[f.string].color} fillOpacity="0.24" />
              <circle cx={dotX(f)} cy={rowY(f.string)} r={rDot} fill={STRINGS[f.string].color} />
              <text x={dotX(f)} y={rowY(f.string) + 8} fontSize="22" fontWeight="900" fill="#171020" textAnchor="middle">
                {f.finger}
              </text>
            </>
          )}
          {showNames && note && (
            <text
              x={dotX(f)}
              y={rowY(f.string) - rDot - 8}
              fontSize="15"
              fontWeight="800"
              fill="#F6EDDF"
              textAnchor="middle"
            >
              {noteLabelShort(note)}
            </text>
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
