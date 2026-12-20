"use client";
import { useState } from "react";
import { useLang } from "@/lib/i18n-client";
import { BowShape } from "./Bow";
import { ViolinShape } from "./Violin";

export type TechId = "vibrato" | "tremolo" | "trill" | "spiccato" | "pizzicato" | "harmonic" | "bariolage" | "shifting";
type Angle = "all" | "bow" | "left" | "body";

const TXT = {
  vi: {
    all: "Cả 3 góc",
    bow: "Góc cây vĩ & tiếp xúc",
    left: "Góc ngón tay & dây đàn",
    body: "Góc khớp chuyển động",
    slow: "0.5× Chậm",
    normal: "1× Chuẩn",
    pause: "❚❚ Tạm dừng",
    play: "▶ Chạy hoạt hình",
    frog: "Gót",
    bal: "Cân bằng",
    mid: "Giữa",
    tip: "Ngọn",
    bridge: "Ngựa đàn",
    fb: "Bàn phím",
    pos1: "Thế 1",
    pos3: "Thế 3",
    node: "Nút ½ dây (không ấn phím)",
    gap: "Hở phím",
    anchored: "Đầu ngón cố định",
    uArc: "Quỹ đạo chữ U",
    bowNote: {
      vibrato: "Kéo vĩ dài đều ở nửa giữa, gần ngựa đàn vừa phải",
      tremolo: "Rung cổ tay ở 1/3 ngọn vĩ, biên độ nhỏ 2–3 cm",
      trill: "Kéo vĩ liền tiếng ổn định làm nền cho ngón trái láy",
      spiccato: "Vĩ nảy hình chữ U tại điểm cân bằng (1/3 từ gót)",
      pizzicato: "Ngón cái tựa góc bàn phím, ngón trỏ gẩy ngang dây",
      harmonic: "Kéo vĩ nhanh & nhẹ gần ngựa đàn để bồi âm vang",
      bariolage: "Lắc cổ tay đổi góc giữa mặt phẳng dây La và dây Mi",
      shifting: "Giữ vĩ nhẹ và đều khi tay trái trượt chuyển thế",
    },
    leftNote: {
      vibrato: "Đầu ngón giữ nguyên điểm bấm, đốt 1 lăn lùi – tiến",
      tremolo: "Ngón trái bấm ổn định, tập trung hoàn toàn vào cổ tay phải",
      trill: "Ngón 1 giữ cố định; ngón 2 thả rơi từ khớp gốc (~5 mm)",
      spiccato: "Ngón trái bấm gọn, dứt khoát khớp nhịp với độ nảy vĩ",
      pizzicato: "Ngón trái bấm chắc đầu ngón để nốt gẩy ngân vang",
      harmonic: "Chạm hờ tại ½ dây (còn khe hở), sóng dừng rung 2 nửa",
      bariolage: "Giữ ngón bấm trên dây Mi trong khi dây La buông vang",
      shifting: "Ngón cái + bàn tay trượt cùng lúc như một khối thống nhất",
    },
    bodyNote: {
      vibrato: "Chuyển động từ cổ tay / cẳng tay trái, vai & ngón cái thả lỏng",
      tremolo: "Chỉ cổ tay phải lắc nhanh; cánh tay trên giữ yên",
      trill: "Chỉ khớp gốc ngón tay trái hoạt động; cổ tay không gồng",
      spiccato: "Cổ tay phải mềm làm lò xo kiểm soát độ nảy tại điểm cân bằng",
      pizzicato: "Cánh tay phải thu gọn, chuyển động chỉ ở ngón trỏ",
      harmonic: "Tay trái nhẹ tối đa, tốc độ vĩ tay phải nhanh và thoáng",
      bariolage: "Cẳng tay phải xoay nhẹ đổi mặt phẳng dây, không nhún vai",
      shifting: "Cả cẳng tay trái đưa bàn tay trượt mượt lên thân đàn",
    },
  },
  en: {
    all: "All 3 angles",
    bow: "Bow & Contact Point",
    left: "Finger & String Profile",
    body: "Joint Mechanics",
    slow: "0.5× Slow",
    normal: "1× Normal",
    pause: "❚❚ Pause",
    play: "▶ Animate",
    frog: "Frog",
    bal: "Balance",
    mid: "Middle",
    tip: "Tip",
    bridge: "Bridge",
    fb: "Fingerboard",
    pos1: "1st Pos",
    pos3: "3rd Pos",
    node: "½ Node (no press)",
    gap: "Air gap",
    anchored: "Tip anchored",
    uArc: "U-shaped bounce",
    bowNote: {
      vibrato: "Sustained legato stroke in the middle bow",
      tremolo: "Rapid wrist strokes in the upper third (2–3 cm)",
      trill: "Steady legato bow supporting rapid left-hand trills",
      spiccato: "Shallow U-arc bounce at the balance point (1/3 from frog)",
      pizzicato: "Thumb anchored at fingerboard corner; index plucks across",
      harmonic: "Fast, light bow stroke closer to the bridge",
      bariolage: "Rock bow angle smoothly between A and E string planes",
      shifting: "Lighten bow slightly as the left hand glides",
    },
    leftNote: {
      vibrato: "Fingertip pad stays anchored; 1st knuckle rocks back & upright",
      tremolo: "Left fingers stay steady so focus remains on right wrist",
      trill: "Finger 1 anchored; finger 2 drops from base knuckle (~5 mm)",
      spiccato: "Crisp left-finger placement timed with each bow bounce",
      pizzicato: "Firm left fingertips so plucked notes ring clearly",
      harmonic: "Light touch at ½ string (visible gap); 2-loop standing wave",
      bariolage: "Hold fingered note on E while open A rings freely",
      shifting: "Thumb and hand glide together as one unified frame",
    },
    bodyNote: {
      vibrato: "Driven by left wrist/forearm; thumb and shoulder relaxed",
      tremolo: "Right wrist drives the motion; upper arm stays calm",
      trill: "Motion isolated to left MCP knuckle; zero wrist tension",
      spiccato: "Supple right wrist acts as a spring at the balance point",
      pizzicato: "Right arm relaxed; motion isolated to index finger",
      harmonic: "Feather-light left touch paired with brisk, airy bow",
      bariolage: "Gentle right-forearm rotation between planes, no shoulder lift",
      shifting: "Left forearm carries hand and thumb smoothly up the neck",
    },
  },
};

function BowContactAngle({ tech, playing, durMult }: { tech: TechId; playing: boolean; durMult: number }) {
  const lang = useLang();
  const l = TXT[lang];
  const state = playing ? "running" : "paused";

  // Vùng vĩ: 0 = gót, 1 = cân bằng, 2 = giữa, 3 = ngọn
  const zoneRange =
    tech === "tremolo" ? [0.68, 0.96] : tech === "spiccato" ? [0.22, 0.45] : tech === "bariolage" ? [0.35, 0.65] : [0.2, 0.8];

  const bowAnim =
    tech === "tremolo"
      ? `tb-trem ${0.22 * durMult}s ease-in-out infinite`
      : tech === "spiccato"
        ? `tb-spic ${0.55 * durMult}s ease-in-out infinite`
        : tech === "bariolage"
          ? `tb-bari ${0.75 * durMult}s ease-in-out infinite`
          : tech === "pizzicato"
            ? "none"
            : `tb-leg ${tech === "harmonic" ? 1.1 * durMult : 2.2 * durMult}s ease-in-out infinite`;

  return (
    <div className="space-y-1.5">
      <svg viewBox="0 0 360 210" className="w-full rounded-xl bg-[#110c16] ring-1 ring-white/10" role="img" aria-label={l.bow}>
        <style>{`
          @keyframes tb-leg { 0%,100% { transform: translate(-115px, 102px) scale(0.36); } 50% { transform: translate(60px, 102px) scale(0.36); } }
          @keyframes tb-trem { 0%,100% { transform: translate(78px, 102px) scale(0.36); } 50% { transform: translate(96px, 102px) scale(0.36); } }
          @keyframes tb-spic { 0%,100% { transform: translate(-35px, 84px) rotate(-5deg) scale(0.36); } 50% { transform: translate(5px, 103px) rotate(1deg) scale(0.36); } }
          @keyframes tb-bari { 0%,100% { transform: translate(-25px, 98px) rotate(-7deg) scale(0.36); } 50% { transform: translate(10px, 104px) rotate(7deg) scale(0.36); } }
          @keyframes tb-pluck { 0%,100% { transform: translate(192px, 56px); } 45% { transform: translate(214px, 60px); } 65% { transform: translate(202px, 48px); } }
          @keyframes tb-str { 0%,100% { stroke-width: 1.5; } 50% { stroke-width: 3.4; } }
        `}</style>
        {/* Thân đàn violin thật thu nhỏ vùng tiếp xúc */}
        <g transform="translate(180 120) scale(0.82) translate(-150 -520)">
          <ViolinShape id={`va-${tech}`} />
        </g>

        {/* Vùng tiếp xúc khuyên dùng */}
        <rect x="128" y={tech === "harmonic" ? 114 : 96} width="104" height="10" rx="5" fill="#e2b45b" opacity=".22" />

        {/* Cây vĩ hoặc bàn tay pizzicato */}
        {tech === "pizzicato" ? (
          <g>
            {/* Ngón cái tựa góc bàn phím */}
            <circle cx="152" cy="54" r="6.5" fill="#c58a64" stroke="#110c16" strokeWidth="1.5" />
            <g style={{ animation: `tb-pluck ${0.7 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
              <path d="M0,0 L26,14" stroke="#e8b892" strokeWidth="9" strokeLinecap="round" />
              <circle cx="0" cy="0" r="6" fill="#f3cba8" stroke="#110c16" strokeWidth="1.5" />
            </g>
            <line x1="186" y1="0" x2="195" y2="210" stroke="#5fb3a1" style={{ animation: `tb-str ${0.7 * durMult}s ease-in-out infinite`, animationPlayState: state }} />
          </g>
        ) : (
          <g style={{ animation: bowAnim, animationPlayState: state }}>
            <BowShape id={`ba-${tech}`} />
          </g>
        )}

        {/* Thanh chỉ vùng cây vĩ (Gót - Cân bằng - Giữa - Ngọn) */}
        {tech !== "pizzicato" && (
          <g transform="translate(30 182)">
            <rect x="0" y="0" width="300" height="6" rx="3" fill="#ffffff18" />
            <rect x={zoneRange[0] * 300} y="-1" width={(zoneRange[1] - zoneRange[0]) * 300} height="8" rx="4" fill="#e2b45b" />
            <circle cx={300 * 0.3} cy="3" r="3.5" fill="#5fb3a1" />
            <text x="0" y="18" fontSize="9" fill="#b8ab9b">{l.frog}</text>
            <text x="90" y="18" fontSize="9" fill="#5fb3a1" textAnchor="middle">{l.bal}</text>
            <text x="150" y="18" fontSize="9" fill="#b8ab9b" textAnchor="middle">{l.mid}</text>
            <text x="300" y="18" fontSize="9" fill="#b8ab9b" textAnchor="end">{l.tip}</text>
          </g>
        )}
      </svg>
      <p className="text-[11px] leading-snug text-cream/80">{l.bowNote[tech]}</p>
    </div>
  );
}

function FingerStringAngle({ tech, playing, durMult }: { tech: TechId; playing: boolean; durMult: number }) {
  const lang = useLang();
  const l = TXT[lang];
  const state = playing ? "running" : "paused";

  // Đối với spiccato & bariolage, góc 2 là mặt cắt ngang vòm ngựa đàn (bridge arch cross-section)!
  if (tech === "spiccato" || tech === "bariolage") {
    const strings = [
      { x: 105, y: 124, label: "G", col: "#e0a040" },
      { x: 152, y: 106, label: "D", col: "#d9734e" },
      { x: 208, y: 106, label: "A", col: "#5fb3a1" },
      { x: 255, y: 124, label: "E", col: "#6c8fe0" },
    ];
    return (
      <div className="space-y-1.5">
        <svg viewBox="0 0 360 210" className="w-full rounded-xl bg-[#110c16] ring-1 ring-white/10" role="img" aria-label={l.left}>
          <style>{`
            @keyframes tc-uarc { 0%,100% { transform: translate(-44px, -28px) rotate(-8deg); } 50% { transform: translate(0px, 0px) rotate(0deg); } }
            @keyframes tc-rock { 0%,100% { transform: rotate(-11deg); } 50% { transform: rotate(15deg); } }
          `}</style>
          {/* Vòm ngựa đàn nhìn từ phía bàn phím */}
          <path d="M72,190 L92,130 Q180,96 268,130 L288,190 Z" fill="#e5ca94" stroke="#9a7a45" strokeWidth="1.5" />
          <text x="180" y="170" fontSize="11" fontWeight="700" fill="#3d1a08" textAnchor="middle">{l.bridge}</text>
          {strings.map((s) => (
            <g key={s.label}>
              <circle cx={s.x} cy={s.y} r="5.5" fill={s.col} stroke="#110c16" strokeWidth="1.5" />
              <text x={s.x} y={s.y + 18} fontSize="10" fontWeight="700" fill="#3d1a08" textAnchor="middle">{s.label}</text>
            </g>
          ))}
          {tech === "spiccato" ? (
            <>
              <path d="M120,66 Q180,104 240,66" fill="none" stroke="#e2b45b" strokeWidth="1.5" strokeDasharray="4 3" />
              <text x="180" y="42" fontSize="10" fill="#e2b45b" textAnchor="middle">{l.uArc}</text>
              <g style={{ transformOrigin: "208px 98px", animation: `tc-uarc ${0.55 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
                <line x1="88" y1="98" x2="310" y2="98" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" />
                <line x1="88" y1="92" x2="310" y2="92" stroke="#b8642e" strokeWidth="5" strokeLinecap="round" />
              </g>
            </>
          ) : (
            <g style={{ transformOrigin: "228px 104px", animation: `tc-rock ${0.75 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
              <line x1="100" y1="98" x2="320" y2="98" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" />
              <line x1="100" y1="92" x2="320" y2="92" stroke="#b8642e" strokeWidth="5" strokeLinecap="round" />
            </g>
          )}
        </svg>
        <p className="text-[11px] leading-snug text-cream/80">{l.leftNote[tech]}</p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <svg viewBox="0 0 360 210" className="w-full rounded-xl bg-[#110c16] ring-1 ring-white/10" role="img" aria-label={l.left}>
        <style>{`
          @keyframes tl-vib { 0%,100% { transform: rotate(0deg); } 50% { transform: rotate(-16deg); } }
          @keyframes tl-trill { 0%,100% { transform: rotate(-18deg); } 50% { transform: rotate(0deg); } }
          @keyframes tl-shift { 0%,100% { transform: translateX(0px); } 50% { transform: translateX(92px); } }
          @keyframes tl-harm { 0%,100% { opacity: .45; } 50% { opacity: 1; } }
        `}</style>
        {/* Mặt cắt ngang cần đàn & bàn phím gỗ mun */}
        <rect x="24" y="138" width="312" height="22" rx="6" fill="#8b451c" />
        <rect x="24" y="124" width="312" height="16" rx="3" fill="#171210" />
        <rect x="22" y="120" width="8" height="20" rx="2" fill="#efe3c8" />

        <line x1="95" y1="124" x2="95" y2="140" stroke="#e2b45b" strokeOpacity=".5" strokeDasharray="3 2" />
        <text x="95" y="178" fontSize="9.5" fill="#b8ab9b" textAnchor="middle">{l.pos1}</text>
        <line x1="187" y1="124" x2="187" y2="140" stroke="#5fb3a1" strokeOpacity=".6" strokeDasharray="3 2" />
        <text x="187" y="178" fontSize="9.5" fill="#5fb3a1" textAnchor="middle">{l.pos3}</text>

        {tech === "harmonic" ? (
          <>
            {/* Dây rung 2 bụng sóng dừng */}
            <path d="M30,112 Q110,98 190,112 Q265,126 336,112" fill="none" stroke="#5fb3a1" strokeWidth="2.5" style={{ animation: `tl-harm ${0.4 * durMult}s ease-in-out infinite`, animationPlayState: state }} />
            <circle cx="190" cy="112" r="4.5" fill="#5fb3a1" />
            {/* Khe hở giữa dây và bàn phím */}
            <path d="M190,112 L190,124" stroke="#e2b45b" strokeDasharray="2 2" />
            <text x="234" y="121" fontSize="9" fill="#e2b45b">{l.gap}</text>
            <text x="190" y="28" fontSize="10" fill="#5fb3a1" textAnchor="middle">{l.node}</text>
            {/* Ngón tay chạm hờ */}
            <path d="M180,44 Q188,74 190,104" stroke="#e8b892" strokeWidth="12" strokeLinecap="round" fill="none" />
            <circle cx="190" cy="105" r="5.5" fill="#5fb3a1" />
          </>
        ) : tech === "vibrato" ? (
          <>
            {/* Dây bấm xuống bàn phím */}
            <path d="M30,112 L140,123 L336,112" fill="none" stroke="#e2b45b" strokeWidth="2.2" />
            {/* Điểm đầu ngón cố định */}
            <circle cx="140" cy="120" r="6" fill="#5fb3a1" />
            <text x="140" y="196" fontSize="9.5" fill="#5fb3a1" textAnchor="middle">{l.anchored}</text>
            {/* Đốt 1 lăn lùi-tiến quanh đầu ngón cố định */}
            <g style={{ transformOrigin: "140px 120px", animation: `tl-vib ${0.28 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
              <path d="M140,120 L130,78 L112,50" stroke="#e8b892" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <circle cx="130" cy="78" r="4" fill="#e2b45b" />
            </g>
          </>
        ) : tech === "trill" ? (
          <>
            <path d="M30,112 L95,123 L336,112" fill="none" stroke="#e2b45b" strokeWidth="2.2" />
            {/* Ngón 1 cố định */}
            <path d="M84,48 L92,84 L95,120" stroke="#d9a27c" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="95" cy="120" r="5.5" fill="#5fb3a1" />
            {/* Ngón 2 gõ từ khớp gốc (MCP) */}
            <g style={{ transformOrigin: "118px 50px", animation: `tl-trill ${0.24 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
              <path d="M118,50 L128,84 L132,118" stroke="#f0c8a4" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <circle cx="132" cy="118" r="6" fill="#e2b45b" />
            </g>
            <circle cx="118" cy="50" r="5" fill="#e2b45b" opacity=".8" />
          </>
        ) : tech === "shifting" ? (
          <>
            <line x1="30" y1="114" x2="336" y2="114" stroke="#e2b45b" strokeWidth="2.2" />
            {/* Bàn tay + ngón cái trượt cùng một khối */}
            <g style={{ animation: `tl-shift ${1.9 * durMult}s ease-in-out infinite`, animationPlayState: state }}>
              <path d="M95,160 L95,120 L84,54" stroke="#e8b892" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <circle cx="95" cy="120" r="6" fill="#e2b45b" />
              <circle cx="95" cy="162" r="7" fill="#c58a64" stroke="#110c16" strokeWidth="1.5" />
            </g>
          </>
        ) : (
          <>
            <path d="M30,112 L95,123 L336,112" fill="none" stroke="#e2b45b" strokeWidth="2.2" />
            <path d="M84,50 L92,86 L95,120" stroke="#e8b892" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="95" cy="120" r="5.5" fill="#5fb3a1" />
          </>
        )}
      </svg>
      <p className="text-[11px] leading-snug text-cream/80">{l.leftNote[tech]}</p>
    </div>
  );
}

function JointMechanicsAngle({ tech, playing, durMult }: { tech: TechId; playing: boolean; durMult: number }) {
  const lang = useLang();
  const l = TXT[lang];
  const state = playing ? "running" : "paused";

  const isLeftTech = tech === "vibrato" || tech === "trill" || tech === "shifting" || tech === "harmonic";
  const rightWristAnim =
    tech === "tremolo"
      ? `tm-rwrist ${0.22 * durMult}s ease-in-out infinite`
      : tech === "spiccato" || tech === "bariolage"
        ? `tm-rwrist ${0.65 * durMult}s ease-in-out infinite`
        : "none";
  const rightArmAnim = !isLeftTech && tech !== "tremolo" && tech !== "pizzicato" ? `tm-rarm ${1.8 * durMult}s ease-in-out infinite` : "none";

  return (
    <div className="space-y-1.5">
      <svg viewBox="0 0 360 210" className="w-full rounded-xl bg-[#110c16] ring-1 ring-white/10" role="img" aria-label={l.body}>
        <style>{`
          @keyframes tm-rwrist { 0%,100% { transform: rotate(-10deg); } 50% { transform: rotate(10deg); } }
          @keyframes tm-rarm { 0%,100% { transform: rotate(-5deg); } 50% { transform: rotate(7deg); } }
          @keyframes tm-lshift { 0%,100% { transform: rotate(0deg); } 50% { transform: rotate(-12deg); } }
        `}</style>
        {/* Thân người chơi tỉ lệ chuẩn */}
        <path d="M110,118 C118,96 144,92 175,92 C206,92 228,97 235,118 L238,210 L106,210 Z" fill="#231c2c" />
        <path d="M162,92 L175,118 L188,92" fill="#e9e0d2" />
        <g transform="rotate(12 164 56)">
          <ellipse cx="164" cy="56" rx="20" ry="26" fill="#e8b892" />
          <path d="M144,54 C142,30 158,24 170,26 C183,28 186,42 184,54 C178,43 156,41 144,54 Z" fill="#2c1a10" />
        </g>

        {/* Đàn violin đặt nghiêng 45° */}
        <g transform="translate(178 96) rotate(64) scale(0.18) translate(-150 -700)">
          <ViolinShape id={`vm-${tech}`} />
        </g>

        {/* Tay trái */}
        <g style={{ transformOrigin: "234px 118px", animation: tech === "shifting" ? `tm-lshift ${1.9 * durMult}s ease-in-out infinite` : "none", animationPlayState: state }}>
          <path d="M234,118 L254,158 L266,76" stroke="#2c2338" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="266" cy="74" r="7" fill="#e8b892" />
        </g>

        {/* Tay phải + vĩ */}
        <path d="M116,118 L124,90" stroke="#2c2338" strokeWidth="17" strokeLinecap="round" fill="none" />
        <g style={{ transformOrigin: "124px 90px", animation: rightArmAnim, animationPlayState: state }}>
          <path d="M124,90 L192,66" stroke="#e8b892" strokeWidth="11" strokeLinecap="round" fill="none" />
          <g style={{ transformOrigin: "192px 66px", animation: rightWristAnim, animationPlayState: state }}>
            <circle cx="192" cy="66" r="6" fill="#e8b892" />
            <line x1="176" y1="88" x2="238" y2="18" stroke="#c87838" strokeWidth="3.2" strokeLinecap="round" />
          </g>
        </g>

        {/* Vòng tròn định vị khớp chuyển động chính */}
        <circle
          cx={isLeftTech ? 266 : 192}
          cy={isLeftTech ? 74 : 66}
          r="16"
          fill="none"
          stroke={isLeftTech ? "#5fb3a1" : "#e2b45b"}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      </svg>
      <p className="text-[11px] leading-snug text-cream/80">{l.bodyNote[tech]}</p>
    </div>
  );
}

export function TechniqueAnim({ tech }: { tech: TechId }) {
  const lang = useLang();
  const l = TXT[lang];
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
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <div className="mb-1 text-[11px] font-semibold text-gold">{l.bow}</div>
            <BowContactAngle tech={tech} playing={playing} durMult={durMult} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold text-teal">{l.left}</div>
            <FingerStringAngle tech={tech} playing={playing} durMult={durMult} />
          </div>
          <div>
            <div className="mb-1 text-[11px] font-semibold text-cream/85">{l.body}</div>
            <JointMechanicsAngle tech={tech} playing={playing} durMult={durMult} />
          </div>
        </div>
      ) : angle === "bow" ? (
        <BowContactAngle tech={tech} playing={playing} durMult={durMult} />
      ) : angle === "left" ? (
        <FingerStringAngle tech={tech} playing={playing} durMult={durMult} />
      ) : (
        <JointMechanicsAngle tech={tech} playing={playing} durMult={durMult} />
      )}
    </div>
  );
}
