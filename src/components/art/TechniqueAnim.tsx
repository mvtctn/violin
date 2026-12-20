"use client";
import { useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { BowShape } from "./Bow";

export type TechId = "vibrato" | "tremolo" | "trill" | "spiccato" | "pizzicato" | "harmonic" | "bariolage" | "shifting";
type Angle = "all" | "bow" | "left" | "body";

const LABELS = {
  vi: {
    all: "Cả 3 góc",
    bow: "Góc cây vĩ & dây",
    left: "Góc tay trái & phím",
    body: "Góc toàn thân & tay",
    slow: "0.5× Chậm",
    normal: "1× Chuẩn",
    pause: "❚❚ Tạm dừng",
    play: "▶ Chạy hoạt hình",
    bridge: "Ngựa đàn",
    fb: "Bàn phím",
    pos1: "Thế 1",
    pos3: "Thế 3",
    node: "Điểm nút ½ dây",
  },
  en: {
    all: "All 3 angles",
    bow: "Bow & String",
    left: "Left Hand & Fingerboard",
    body: "Full Posture & Arm",
    slow: "0.5× Slow",
    normal: "1× Normal",
    pause: "❚❚ Pause",
    play: "▶ Animate",
    bridge: "Bridge",
    fb: "Fingerboard",
    pos1: "1st Pos",
    pos3: "3rd Pos",
    node: "½ String Node",
  },
};

function BowAngleSvg({ tech, playing, durMult }: { tech: TechId; playing: boolean; durMult: number }) {
  const lang = useLang();
  const l = LABELS[lang];
  const state = playing ? "running" : "paused";

  const bowAnim =
    tech === "tremolo"
      ? `ta-tremolo ${0.22 * durMult}s ease-in-out infinite`
      : tech === "spiccato"
        ? `ta-spiccato ${0.55 * durMult}s ease-in-out infinite`
        : tech === "bariolage"
          ? `ta-bariolage ${0.8 * durMult}s ease-in-out infinite`
          : tech === "pizzicato"
            ? "none"
            : tech === "harmonic"
              ? `ta-legato ${1.2 * durMult}s ease-in-out infinite`
              : `ta-legato ${2.0 * durMult}s ease-in-out infinite`;

  return (
    <svg viewBox="0 0 360 200" className="w-full rounded-xl bg-[#130e19]" role="img" aria-label={l.bow}>
      <style>{`
        @keyframes ta-legato { 0%,100% { transform: translate(-110px, 92px) scale(0.36); } 50% { transform: translate(65px, 92px) scale(0.36); } }
        @keyframes ta-tremolo { 0%,100% { transform: translate(75px, 92px) scale(0.36); } 50% { transform: translate(98px, 92px) scale(0.36); } }
        @keyframes ta-spiccato { 0%,100% { transform: translate(-25px, 72px) rotate(-6deg) scale(0.36); } 50% { transform: translate(15px, 94px) rotate(2deg) scale(0.36); } }
        @keyframes ta-bariolage { 0%,100% { transform: translate(-30px, 90px) rotate(-8deg) scale(0.36); } 50% { transform: translate(20px, 96px) rotate(8deg) scale(0.36); } }
        @keyframes ta-pluck { 0%,100% { transform: translate(185px, 76px); } 45% { transform: translate(206px, 84px); } 60% { transform: translate(198px, 68px); } }
        @keyframes ta-ring { 0%,100% { stroke-width: 1.8; opacity: .85; } 50% { stroke-width: 3.6; opacity: 1; } }
      `}</style>
      {/* Violin top closeup */}
      <path d="M70,0 C50,60 50,140 80,200 L280,200 C310,140 310,60 290,0 Z" fill="#6f2e10" opacity=".88" />
      <path d="M142,0 L218,0 L214,62 Q180,68 146,62 Z" fill="#171210" />
      <path d="M134,152 Q180,136 226,152 L228,164 L132,164 Z" fill="#e5ca94" />
      <text x="180" y="180" fontSize="9" fill="#cbbfae" textAnchor="middle">{l.bridge}</text>
      <text x="180" y="18" fontSize="9" fill="#cbbfae" textAnchor="middle">{l.fb}</text>

      {/* 4 strings */}
      {[158, 172, 188, 202].map((x, i) => (
        <line
          key={i}
          x1={x}
          y1="0"
          x2={x}
          y2="200"
          stroke={["#e0a040", "#d9734e", "#5fb3a1", "#6c8fe0"][i]}
          strokeWidth={2.4 - i * 0.3}
          style={tech === "pizzicato" && i === 2 ? { animation: `ta-ring ${0.65 * durMult}s ease-in-out infinite`, animationPlayState: state } : undefined}
        />
      ))}

      {/* Bow or Pizzicato finger */}
      {tech === "pizzicato" ? (
        <g style={{ animation: `ta-pluck ${0.7 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
          <circle cx="0" cy="0" r="11" fill="#e8b892" stroke="#110c16" strokeWidth="2" />
          <path d="M6,2 L28,18" stroke="#e8b892" strokeWidth="10" strokeLinecap="round" />
        </g>
      ) : (
        <g style={{ animation: bowAnim, animationPlayState: state }}>
          <BowShape id={`tab-${tech}`} />
        </g>
      )}

      {/* Contact zone indicator */}
      <rect x="132" y={tech === "harmonic" ? 114 : 96} width="96" height="12" rx="6" fill="#e2b45b" opacity=".18" />
    </svg>
  );
}

function LeftHandAngleSvg({ tech, playing, durMult }: { tech: TechId; playing: boolean; durMult: number }) {
  const lang = useLang();
  const l = LABELS[lang];
  const state = playing ? "running" : "paused";

  return (
    <svg viewBox="0 0 360 200" className="w-full rounded-xl bg-[#130e19]" role="img" aria-label={l.left}>
      <style>{`
        @keyframes ta-vib { 0%,100% { transform: translateX(-5px) rotate(-6deg); } 50% { transform: translateX(5px) rotate(6deg); } }
        @keyframes ta-trill { 0%,100% { transform: translateY(-14px); opacity: .55; } 50% { transform: translateY(0px); opacity: 1; } }
        @keyframes ta-shift { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(92px); } }
        @keyframes ta-wave { 0%,100% { d: path("M48,98 Q180,86 312,98"); } 50% { d: path("M48,98 Q180,110 312,98"); } }
      `}</style>

      {/* Neck + Fingerboard side/top angle */}
      <rect x="24" y="128" width="312" height="22" rx="6" fill="#8b451c" />
      <rect x="24" y="114" width="312" height="16" rx="3" fill="#171210" />
      <rect x="22" y="110" width="8" height="20" rx="2" fill="#efe3c8" />

      {/* Position markers */}
      <line x1="95" y1="114" x2="95" y2="130" stroke="#e2b45b" strokeOpacity=".45" strokeDasharray="3 2" />
      <text x="95" y="168" fontSize="9.5" fill="#b8ab9b" textAnchor="middle">{l.pos1}</text>
      <line x1="187" y1="114" x2="187" y2="130" stroke="#5fb3a1" strokeOpacity=".55" strokeDasharray="3 2" />
      <text x="187" y="168" fontSize="9.5" fill="#5fb3a1" textAnchor="middle">{l.pos3}</text>

      {/* String */}
      {tech === "harmonic" ? (
        <>
          <path d="M30,104 Q110,92 190,104 Q260,116 336,104" fill="none" stroke="#5fb3a1" strokeWidth="2.4" />
          <circle cx="190" cy="104" r="5" fill="#5fb3a1" />
          <text x="190" y="34" fontSize="10" fill="#5fb3a1" textAnchor="middle">{l.node}</text>
        </>
      ) : (
        <line x1="30" y1="104" x2="336" y2="104" stroke="#e2b45b" strokeWidth="2.2" />
      )}

      {/* Animated Left Hand / Fingers */}
      {tech === "vibrato" ? (
        <g style={{ transformOrigin: "130px 104px", animation: `ta-vib ${0.28 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
          <path d="M118,46 Q128,72 130,102" stroke="#e8b892" strokeWidth="14" strokeLinecap="round" fill="none" />
          <circle cx="130" cy="102" r="7" fill="#e2b45b" />
        </g>
      ) : tech === "trill" ? (
        <>
          <path d="M92,48 Q95,75 95,102" stroke="#e8b892" strokeWidth="13" strokeLinecap="round" fill="none" />
          <circle cx="95" cy="102" r="6" fill="#5fb3a1" />
          <g style={{ animation: `ta-trill ${0.24 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
            <path d="M126,44 Q130,72 130,102" stroke="#f0c8a4" strokeWidth="13" strokeLinecap="round" fill="none" />
            <circle cx="130" cy="102" r="6.5" fill="#e2b45b" />
          </g>
        </>
      ) : tech === "shifting" ? (
        <g style={{ animation: `ta-shift ${1.8 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
          <path d="M88,52 Q95,78 95,102" stroke="#e8b892" strokeWidth="14" strokeLinecap="round" fill="none" />
          <circle cx="95" cy="102" r="7" fill="#e2b45b" />
          <circle cx="95" cy="154" r="7" fill="#c58a64" />
        </g>
      ) : tech === "harmonic" ? (
        <g>
          <path d="M184,42 Q190,68 190,94" stroke="#e8b892" strokeWidth="12" strokeLinecap="round" fill="none" />
          <circle cx="190" cy="96" r="6" fill="#5fb3a1" opacity=".8" />
        </g>
      ) : (
        <g>
          <path d="M92,48 Q95,75 95,102" stroke="#e8b892" strokeWidth="13" strokeLinecap="round" fill="none" />
          <path d="M126,48 Q130,75 130,102" stroke="#e8b892" strokeWidth="13" strokeLinecap="round" fill="none" />
          <circle cx="95" cy="102" r="6" fill="#5fb3a1" />
          <circle cx="130" cy="102" r="6" fill="#e2b45b" />
        </g>
      )}
    </svg>
  );
}

function BodyAngleSvg({ tech, playing, durMult }: { tech: TechId; playing: boolean; durMult: number }) {
  const lang = useLang();
  const l = LABELS[lang];
  const state = playing ? "running" : "paused";
  const rightPivot =
    tech === "tremolo" || tech === "spiccato" || tech === "bariolage"
      ? `ta-wrist ${tech === "tremolo" ? 0.22 * durMult : 0.65 * durMult}s ease-in-out infinite`
      : tech === "pizzicato"
        ? "none"
        : `ta-arm ${1.8 * durMult}s ease-in-out infinite`;

  return (
    <svg viewBox="0 0 360 200" className="w-full rounded-xl bg-[#130e19]" role="img" aria-label={l.body}>
      <style>{`
        @keyframes ta-wrist { 0%,100% { transform: rotate(-7deg); } 50% { transform: rotate(8deg); } }
        @keyframes ta-arm { 0%,100% { transform: translate(-10px, 6px); } 50% { transform: translate(12px, -6px); } }
        @keyframes ta-lshift { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(-14px); } }
      `}</style>
      {/* Head & Torso */}
      <path d="M105,120 C112,95 140,92 175,92 C210,92 232,96 238,120 L242,200 L102,200 Z" fill="#231c2c" />
      <ellipse cx="164" cy="56" rx="22" ry="28" fill="#e8b892" transform="rotate(10 164 56)" />
      <path d="M142,54 C140,28 158,24 170,26 C185,28 188,42 186,56 C180,44 156,42 142,54 Z" fill="#2c1a10" />

      {/* Violin held at 45 deg */}
      <g transform="translate(178 96) rotate(58)">
        <rect x="-14" y="-36" width="28" height="46" rx="12" fill="#9c4516" />
        <rect x="-4" y="-82" width="8" height="48" fill="#181311" />
      </g>

      {/* Left arm */}
      <g style={tech === "shifting" ? { animation: `ta-lshift ${1.8 * durMult}s ease-in-out infinite`, animationPlayState: state } : undefined}>
        <path d="M230,115 L252,152 L262,82" stroke="#2c2338" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="262" cy="80" r="8" fill="#e8b892" />
      </g>

      {/* Right arm + bow */}
      <path d="M112,118 L120,90" stroke="#2c2338" strokeWidth="18" strokeLinecap="round" fill="none" />
      <g style={{ transformOrigin: "120px 90px", animation: rightPivot, animationPlayState: state }}>
        <path d="M120,90 L195,68" stroke="#e8b892" strokeWidth="12" strokeLinecap="round" fill="none" />
        <line x1="175" y1="95" x2="235" y2="25" stroke="#c87838" strokeWidth="3.5" strokeLinecap="round" />
      </g>

      {/* Focus highlight ring */}
      <circle
        cx={tech === "vibrato" || tech === "trill" || tech === "shifting" || tech === "harmonic" ? 262 : 195}
        cy={tech === "vibrato" || tech === "trill" || tech === "shifting" || tech === "harmonic" ? 80 : 68}
        r="18"
        fill="none"
        stroke="#e2b45b"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
    </svg>
  );
}

export function TechniqueAnim({ tech }: { tech: TechId }) {
  const lang = useLang();
  const l = LABELS[lang];
  const [angle, setAngle] = useState<Angle>("all");
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const durMult = slow ? 2 : 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "bow", "left", "body"] as Angle[]).map((a) => (
            <button key={a} type="button" onClick={() => setAngle(a)} className={`chip !px-2.5 !py-1 text-xs ${angle === a ? "!bg-gold !text-ink" : ""}`}>
              {l[a]}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setSlow((s) => !s)} className={`chip !px-2.5 !py-1 text-xs ${slow ? "!border-teal/50 !text-teal" : ""}`}>
            {slow ? l.slow : l.normal}
          </button>
          <button type="button" onClick={() => setPlaying((p) => !p)} className="chip !px-2.5 !py-1 text-xs">
            {playing ? l.pause : l.play}
          </button>
        </div>
      </div>

      {angle === "all" ? (
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div>
            <div className="mb-1 text-[11px] font-semibold text-gold">{l.bow}</div>
            <BowAngleSvg tech={tech} playing={playing} durMult={durMult} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold text-teal">{l.left}</div>
            <LeftHandAngleSvg tech={tech} playing={playing} durMult={durMult} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold text-cream/80">{l.body}</div>
            <BodyAngleSvg tech={tech} playing={playing} durMult={durMult} />
          </div>
        </div>
      ) : angle === "bow" ? (
        <BowAngleSvg tech={tech} playing={playing} durMult={durMult} />
      ) : angle === "left" ? (
        <LeftHandAngleSvg tech={tech} playing={playing} durMult={durMult} />
      ) : (
        <BodyAngleSvg tech={tech} playing={playing} durMult={durMult} />
      )}
    </div>
  );
}
