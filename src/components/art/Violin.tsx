"use client";
import { useId } from "react";

/**
 * Violin vẽ vector chi tiết (nhìn chính diện, cuộn đàn hướng lên): mặt gỗ vân sam có vân, lớp varnish,
 * viền purfling, lỗ F, ngựa đàn có lỗ cắt, cần đàn gỗ mun, hộp trục, cuộn đàn, trục, đuôi đàn và vít tinh chỉnh kim loại.
 * Hệ tọa độ 300 × 760, tâm x = 150. Dùng <ViolinShape/> để nhúng vào SVG khác.
 */
type P = [number, number];
type Seg = [P, P, P];
const START: P = [150, 292];
// Nửa phải của thân đàn, từ đỉnh xuống đáy (tỉ lệ violin 4/4 thật)
const RIGHT: Seg[] = [
  [[188, 292], [238, 306], [246, 352]],
  [[252, 386], [246, 420], [229, 438]],
  [[238, 444], [245, 451], [242, 458]],
  [[222, 461], [213, 480], [214, 500]],
  [[215, 520], [222, 539], [242, 543]],
  [[246, 549], [242, 555], [236, 559]],
  [[262, 577], [276, 616], [272, 646]],
  [[266, 692], [214, 714], [150, 714]],
];
const m = ([x, y]: P): P => [300 - x, y];
function bodyPath() {
  let d = `M${START.join(",")}`;
  for (const [a, b, c] of RIGHT) d += ` C${a.join(",")} ${b.join(",")} ${c.join(",")}`;
  const starts: P[] = [START, ...RIGHT.map((s) => s[2])];
  for (let i = RIGHT.length - 1; i >= 0; i--) {
    const [a, b] = RIGHT[i];
    d += ` C${m(b).join(",")} ${m(a).join(",")} ${m(starts[i]).join(",")}`;
  }
  return d + " Z";
}
export const VIOLIN_BODY = bodyPath();

export const FHOLE = "M0,0 C-9,8 7,16 3,30 C0,42 -8,50 -2,64 C2,74 10,80 8,92";

export function ViolinShape({ vibrating, id: idProp }: { vibrating?: number | null; id?: string }) {
  const autoId = useId();
  const uid = (idProp ?? autoId).replace(/:/g, "");
  const u = (s: string) => `${s}-${uid}`;
  const url = (s: string) => `url(#${u(s)})`;
  const nutX = [143.5, 147.8, 152.2, 156.5];
  const bridgeX = [133, 144.5, 155.5, 167];
  const tailX = [140.5, 146.8, 153.2, 159.5];
  const strCol = [url("sG"), url("sD"), url("sA"), url("sE")];
  const strW = [1.9, 1.6, 1.3, 1.0];
  return (
    <g>
      <defs>
        <radialGradient id={u("varnish")} gradientUnits="userSpaceOnUse" cx="132" cy="470" r="230" fx="120" fy="430">
          <stop offset="0" stopColor="#f2a44a" />
          <stop offset=".35" stopColor="#d06f22" />
          <stop offset=".7" stopColor="#8f3611" />
          <stop offset="1" stopColor="#4a1606" />
        </radialGradient>
        <linearGradient id={u("ebony")} x1="0" x2="1">
          <stop offset="0" stopColor="#050403" />
          <stop offset=".45" stopColor="#2b2621" />
          <stop offset=".55" stopColor="#1a1612" />
          <stop offset="1" stopColor="#050403" />
        </linearGradient>
        <linearGradient id={u("maple")} x1="0" x2="1">
          <stop offset="0" stopColor="#6c2a0c" />
          <stop offset=".3" stopColor="#c4672a" />
          <stop offset=".5" stopColor="#e89a54" />
          <stop offset=".7" stopColor="#c4672a" />
          <stop offset="1" stopColor="#5a2008" />
        </linearGradient>
        <linearGradient id={u("bridge")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7e6c2" />
          <stop offset="1" stopColor="#d9b97f" />
        </linearGradient>
        <linearGradient id={u("metal")} x1="0" x2="1">
          <stop offset="0" stopColor="#6d6a66" />
          <stop offset=".35" stopColor="#f4f2ee" />
          <stop offset=".6" stopColor="#a9a6a1" />
          <stop offset="1" stopColor="#4a4845" />
        </linearGradient>
        <linearGradient id={u("sG")} x1="0" x2="1">
          <stop offset="0" stopColor="#8b8a8f" />
          <stop offset=".5" stopColor="#e9e9ee" />
          <stop offset="1" stopColor="#6d6c72" />
        </linearGradient>
        <linearGradient id={u("sD")} x1="0" x2="1">
          <stop offset="0" stopColor="#9a8a6a" />
          <stop offset=".5" stopColor="#f3e6c6" />
          <stop offset="1" stopColor="#857455" />
        </linearGradient>
        <linearGradient id={u("sA")} x1="0" x2="1">
          <stop offset="0" stopColor="#a1907a" />
          <stop offset=".5" stopColor="#fbf2e2" />
          <stop offset="1" stopColor="#8c7a64" />
        </linearGradient>
        <linearGradient id={u("sE")} x1="0" x2="1">
          <stop offset="0" stopColor="#b9bcc2" />
          <stop offset=".5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#9a9da3" />
        </linearGradient>
        <radialGradient id={u("hl")} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={u("shade")} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset=".6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".45" />
        </linearGradient>
        <filter id={u("grain")} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.55 0.012" numOctaves="3" seed="7" />
          <feColorMatrix values="0 0 0 0 0.18  0 0 0 0 0.06  0 0 0 0 0.01  0 0 0 1.4 -0.55" />
        </filter>
        <filter id={u("blur6")}>
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id={u("drop")} x="-30%" y="-10%" width="160%" height="125%">
          <feDropShadow dx="6" dy="16" stdDeviation="12" floodColor="#000" floodOpacity=".6" />
        </filter>
        <clipPath id={u("clip")}>
          <path d={VIOLIN_BODY} />
        </clipPath>
      </defs>

      <g filter={url("drop")}>
        {/* ===== Thân đàn ===== */}
        <path d={VIOLIN_BODY} fill={url("varnish")} />
        <g clipPath={url("clip")}>
          <rect x="20" y="280" width="260" height="440" filter={url("grain")} opacity=".9" />
          {/* Purfling: viền 3 lớp đen-trắng-đen chìm vào trong mép */}
          <path d={VIOLIN_BODY} fill="none" stroke="#1a0904" strokeWidth="22" />
          <path d={VIOLIN_BODY} fill="none" stroke="#e7c58f" strokeWidth="19" />
          <path d={VIOLIN_BODY} fill="none" stroke="#1a0904" strokeWidth="16.5" />
          <path d={VIOLIN_BODY} fill="none" stroke={url("varnish")} strokeWidth="13" />
          {/* Vòm mặt đàn: sáng bên trái, tối bên phải */}
          <rect x="0" y="280" width="300" height="440" fill={url("shade")} />
          <ellipse cx="112" cy="372" rx="38" ry="52" fill={url("hl")} filter={url("blur6")} />
          <ellipse cx="108" cy="620" rx="48" ry="62" fill={url("hl")} filter={url("blur6")} opacity=".8" />
          <ellipse cx="150" cy="498" rx="16" ry="70" fill="#fff" opacity=".06" />
        </g>
        <path d={VIOLIN_BODY} fill="none" stroke="#2a0d03" strokeWidth="2.2" />
        <path d={VIOLIN_BODY} fill="none" stroke="#ffcf8f" strokeOpacity=".35" strokeWidth="1" transform="translate(-1 -1)" />

        {/* Lỗ F */}
        {[1, -1].map((s) => (
          <g key={s} transform={`translate(${150 - s * 44} 482) scale(${s} 1)`}>
            <path d={FHOLE} fill="none" stroke="#120502" strokeWidth="4.2" strokeLinecap="round" />
            <path d={FHOLE} fill="none" stroke="#000" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="0" cy="-1" r="4.4" fill="#0b0301" />
            <circle cx="8" cy="93" r="4.4" fill="#0b0301" />
            <path d="M-6,46 l9,-3 M-5,49 l9,-3" stroke="#0b0301" strokeWidth="1.4" />
          </g>
        ))}

        {/* Cằm tì (gỗ mun) */}
        <g transform="rotate(-14 98 690)">
          <ellipse cx="98" cy="692" rx="40" ry="19" fill="#000" opacity=".4" filter={url("blur6")} />
          <path d="M60,690 C60,672 136,670 138,688 C140,704 64,712 60,690 Z" fill={url("ebony")} />
          <path d="M70,684 C90,676 120,676 132,684" stroke="#ffffff" strokeOpacity=".25" strokeWidth="2" fill="none" />
        </g>

        {/* ===== Cổ đàn / hộp trục / cuộn đàn ===== */}
        <path d="M137,124 L163,124 L166,300 L134,300 Z" fill={url("maple")} />
        <path d="M135,60 C135,52 165,52 165,60 L163,132 L137,132 Z" fill={url("maple")} stroke="#3d1608" strokeWidth="1" />
        <path d="M141,62 L159,62 L157,122 L143,122 Z" fill="#160804" />
        {/* Cuộn đàn nhìn chính diện: gờ giữa + 2 vòng xoắn hai bên */}
        <g>
          <path d="M136,58 C130,40 134,20 150,14 C166,20 170,40 164,58 Z" fill={url("maple")} stroke="#3d1608" />
          <path d="M150,16 L150,56" stroke="#5b210a" strokeWidth="2" />
          {[1, -1].map((s) => (
            <g key={s} transform={`translate(${150 + s * 13} 36) scale(${s} 1)`}>
              <circle r="11" fill={url("maple")} stroke="#3d1608" />
              <path d="M0,0 m-6,0 a6,6 0 1,1 6,6 a3.6,3.6 0 1,1 -3.6,-3.6" fill="none" stroke="#3d1608" strokeWidth="1.6" />
            </g>
          ))}
        </g>
        {/* Trục lên dây */}
        {[
          [72, -1],
          [88, 1],
          [96, -1],
          [112, 1],
        ].map(([y, s], i) => (
          <g key={i} transform={`translate(150 ${y}) scale(${s} 1)`}>
            <rect x="14" y="-3.5" width="24" height="7" rx="3" fill={url("ebony")} />
            <circle cx="38" cy="0" r="5" fill={url("ebony")} stroke="#c9a66b" strokeWidth="1.2" />
            <path d="M42,-9 C60,-12 64,12 42,9 C46,4 46,-4 42,-9 Z" fill={url("ebony")} stroke="#2e2822" />
            <circle cx="52" cy="0" r="2" fill="#c9a66b" />
          </g>
        ))}

        {/* Bàn phím gỗ mun */}
        <path d="M140.5,120 L159.5,120 L173,478 Q150,486 127,478 Z" fill={url("ebony")} />
        <path d="M150,124 L150,478" stroke="#fff" strokeOpacity=".06" strokeWidth="6" />
        <rect x="139" y="116.5" width="22" height="5" rx="1.5" fill="#efe3c8" />

        {/* Ngựa đàn có lỗ cắt hình tim & hai bên */}
        <g>
          <path d="M120,560 L124,548 C127,540 135,534 150,533 C165,534 173,540 176,548 L180,560 L168,560 C166,554 160,552 156,556 L150,560 L144,556 C140,552 134,554 132,560 Z" fill={url("bridge")} stroke="#9a7a45" strokeWidth=".8" />
          <path d="M146,546 C142,540 150,538 150,543 C150,538 158,540 154,546 L150,551 Z" fill="#3d1a08" opacity=".85" />
          <path d="M128,549 C131,545 134,545 133,549 Z M172,549 C169,545 166,545 167,549 Z" fill="#3d1a08" opacity=".85" />
          <path d="M124,548 C127,540 135,534 150,533 C165,534 173,540 176,548" fill="none" stroke="#fff" strokeOpacity=".5" />
        </g>

        {/* Đuôi đàn + vít tinh chỉnh */}
        <g>
          <path d="M134,592 C134,582 166,582 166,592 L161,694 Q150,702 139,694 Z" fill={url("ebony")} />
          <path d="M140,596 L144,690" stroke="#fff" strokeOpacity=".15" strokeWidth="2" />
          <rect x="140" y="712" width="20" height="6" rx="2" fill={url("ebony")} />
          <circle cx="150" cy="722" r="5" fill={url("ebony")} stroke="#c9a66b" strokeWidth="1" />
          {tailX.map((x, i) => (
            <g key={i}>
              <rect x={x - 2.6} y="594" width="5.2" height="16" rx="1.5" fill={url("metal")} />
              <circle cx={x} cy={600} r="3.6" fill={url("metal")} stroke="#3a3836" strokeWidth=".6" />
              <circle cx={x - 1} cy={599} r="1" fill="#fff" />
            </g>
          ))}
        </g>

        {/* Dây đàn: bóng đổ + dây */}
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <line x1={nutX[i] + 1.2} y1="122" x2={bridgeX[i] + 1.5} y2="534" stroke="#000" strokeOpacity=".45" strokeWidth={strW[i]} />
            <line x1={nutX[i]} y1="120" x2={bridgeX[i]} y2="534" stroke={strCol[i]} strokeWidth={strW[i]} className={vibrating === i ? "vibrate" : undefined} style={{ transformBox: "fill-box" }} />
            <line x1={bridgeX[i]} y1="534" x2={tailX[i]} y2="600" stroke={strCol[i]} strokeWidth={strW[i] * 0.9} />
            <line x1={nutX[i]} y1="120" x2={150 + (i - 1.5) * 5} y2={[72, 88, 96, 112][i]} stroke={strCol[i]} strokeWidth={strW[i] * 0.8} />
          </g>
        ))}
      </g>
    </g>
  );
}

/** Điểm tương tác trên cây đàn */
export const VIOLIN_PARTS = [
  { id: "scroll", x: 150, y: 30 },
  { id: "pegs", x: 192, y: 88 },
  { id: "nut", x: 150, y: 119 },
  { id: "fingerboard", x: 150, y: 270 },
  { id: "strings", x: 160, y: 420 },
  { id: "fhole", x: 104, y: 530 },
  { id: "bridge", x: 150, y: 546 },
  { id: "fine", x: 150, y: 600 },
  { id: "tail", x: 150, y: 660 },
  { id: "body", x: 232, y: 640 },
  { id: "chinrest", x: 96, y: 690 },
] as const;
