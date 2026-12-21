// Violit brand: generates every logo SVG from one set of geometry.
// Run: node design/brand/build.mjs  → writes SVG files next to this script.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = dirname(fileURLToPath(import.meta.url));

export const COLORS = {
  gold: "#CFA55B", // Đồng vàng – màu chính
  goldLight: "#EED9A4", // Vàng sáng – điểm sáng
  goldDeep: "#9C7432", // Đồng đậm – dùng trên nền sáng
  night: "#171020", // Tím đêm – nền chính
  nightDeep: "#0D0912",
  plum: "#2A1B37", // Tím mận – lớp nền phụ
  cream: "#F6EDDF", // Kem – chữ / nền sáng
  rose: "#C55D8A", // Hồng nhung – nhấn phụ
  teal: "#5FB3A1", // Xanh ngọc – trạng thái / thành công
};

/* ------------------------------------------------------------------ */
/* MARK: a flat, modern violin + bow – 512 × 512 artboard, no gradients */
/* ------------------------------------------------------------------ */
// The violin is drawn upright in local coordinates (x centred on 0, y 0 → 446),
// then tilted. Body = right half outline mirrored about x = 0.
const HALF = [
  [44, 150, 78, 164, 79, 204], // upper bout
  [80, 230, 72, 242, 64, 248], // into upper corner
  [50, 256, 46, 272, 48, 290], // C-bout (waist)
  [50, 304, 58, 312, 70, 318], // lower corner
  [88, 330, 96, 350, 95, 376], // lower bout
  [94, 418, 54, 446, 0, 446], // to the end button
];
function bodyPath() {
  let d = "M0 150 ";
  for (const s of HALF) d += `C${s.join(" ")} `;
  // mirror back up the left side (reverse each segment)
  const pts = [[0, 150], ...HALF.map((s) => [s[4], s[5]])];
  for (let i = HALF.length - 1; i >= 0; i--) {
    const s = HALF[i];
    const [px, py] = pts[i];
    d += `C${-s[2]} ${s[3]} ${-s[0]} ${s[1]} ${-px} ${py} `;
  }
  return d + "Z";
}
const BODY = bodyPath();
const NECK = "M-10 40 L10 40 L11 152 L-11 152 Z";
const FINGERBOARD = "M-9 52 L9 52 L15 318 L-15 318 Z";
const PEGBOX = "M-9 18 L9 18 L10 56 L-10 56 Z";
const PEGS = "M-24 26h15v7h-15Z M9 26h15v7h-15Z M-24 42h15v7h-15Z M9 42h15v7h-15Z";
const TAILPIECE = "M-13 360 L13 360 L8 424 C6 430 -6 430 -8 424 Z";
const BRIDGE = "M-24 336 h48 v7 h-48 Z";
// f-holes as simple calligraphic strokes with round terminals
const F_LEFT = "M-26 298 C-31 314 -36 330 -40 352";
const F_RIGHT = "M26 298 C31 314 36 330 40 352";
const STRINGS = [-6, -2, 2, 6];

const TILT = 32; // violin leans to the right
const BOW_ANGLE = -52; // bow crosses near the bridge

function markShapes(p, { simple = false } = {}) {
  // p = { body, dark, line }
  const violin = `
    <g transform="translate(256 256) rotate(${TILT}) scale(.9) translate(0 -223)">
      <path d="${BODY}" fill="${p.body}" transform="scale(.86 1)"/>
      <path d="${NECK}" fill="${p.body}"/>
      <path d="${PEGBOX}" fill="${p.body}"/>
      <circle cx="0" cy="14" r="17" fill="${p.body}"/>
      ${simple ? "" : `<circle cx="3" cy="13" r="8" fill="${p.dark}"/><circle cx="5" cy="12" r="3.5" fill="${p.body}"/><path d="${PEGS}" fill="${p.body}"/>`}
      <path d="${FINGERBOARD}" fill="${p.dark}"/>
      ${simple ? "" : `<path d="${TAILPIECE}" fill="${p.dark}"/>
      <g fill="none" stroke="${p.dark}" stroke-width="7" stroke-linecap="round"><path d="${F_LEFT}"/><path d="${F_RIGHT}"/></g>
      <g fill="${p.dark}"><circle cx="-26" cy="297" r="5.5"/><circle cx="26" cy="297" r="5.5"/><circle cx="-40" cy="354" r="6.5"/><circle cx="40" cy="354" r="6.5"/></g>
      <path d="${BRIDGE}" fill="${p.line}"/>
      <g stroke="${p.line}" stroke-width="1.6">${STRINGS.map((x) => `<line x1="${x * 0.7}" y1="44" x2="${x * 1.6}" y2="392"/>`).join("")}</g>`}
    </g>`;
  const bow = simple
    ? ""
    : `
    <g transform="translate(214 322) rotate(${BOW_ANGLE})">
      <path d="M-4 -250 L4 -250 L3 150 L-3 150 Z" fill="${p.line}"/>
      <path d="M-4 -250 L11 -258 L11 -240 L3 -232 Z" fill="${p.line}"/>
      <rect x="-9" y="112" width="18" height="34" rx="4" fill="${p.body}"/>
      <rect x="-5" y="150" width="10" height="16" rx="3" fill="${p.line}"/>
    </g>`;
  return violin + bow;
}

const PAL = {
  dark: { body: COLORS.gold, dark: COLORS.night, line: COLORS.cream }, // on night background
  light: { body: COLORS.goldDeep, dark: COLORS.cream, line: COLORS.night }, // on cream background
};

/** Bare mark, transparent background. tone: dark (for dark backgrounds) | light | mono-night | mono-cream */
export function markSvg(tone = "dark") {
  const p =
    tone === "mono-night"
      ? { body: COLORS.night, dark: COLORS.cream, line: COLORS.night }
      : tone === "mono-cream"
        ? { body: COLORS.cream, dark: COLORS.night, line: COLORS.cream }
        : PAL[tone];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${markShapes(p)}</svg>`;
}

/** App icon: flat night tile. maskable → full-bleed square, artwork inside the 80% safe zone. */
export function appIconSvg({ maskable = false } = {}) {
  const rx = maskable ? 0 : 112;
  const scale = maskable ? 0.76 : 0.9;
  const off = (512 - 512 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rx}" fill="${COLORS.night}"/>
  <g transform="translate(${off} ${off}) scale(${scale})">${markShapes(PAL.dark)}</g>
</svg>`;
}

/** Favicon (16–32 px): silhouette only – body, neck, scroll, fingerboard. */
export function faviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="${COLORS.night}"/>
  <g transform="translate(20 20) scale(.92)">${markShapes(PAL.dark, { simple: true })}</g>
</svg>`;
}

/* ------------------------------------------------------------------ */
/* WORDMARK: VIOLIT – hand-built high-contrast serif (Didone-like)    */
/* cap height 100, baseline y = 100. No font needed.                  */
/* ------------------------------------------------------------------ */
const S = 3.6; // hairline / serif thickness
const W = 15; // thick stem
const r = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;

const GLYPHS = {
  V: {
    adv: 84,
    d: (x) =>
      `M${x + 4} 0 L${x + 23} 0 L${x + 44} 82 L${x + 71} 0 L${x + 76} 0 L${x + 45} 101 L${x + 39} 101 Z` +
      r(x - 4, 0, 38, S) +
      r(x + 63, 0, 22, S),
  },
  I: { adv: 33, d: (x) => r(x + 9, 0, W, 100) + r(x, 0, 33, S) + r(x, 100 - S, 33, S) },
  O: {
    adv: 92,
    // vertical stress: thick sides, hairline top & bottom (even-odd)
    d: (x) => {
      const cx = x + 46;
      const e = (rx, ry) => `M${cx - rx} 50 A${rx} ${ry} 0 1 0 ${cx + rx} 50 A${rx} ${ry} 0 1 0 ${cx - rx} 50 Z`;
      return e(45, 51.5) + e(29.5, 47.6);
    },
    evenodd: true,
  },
  L: {
    adv: 70,
    d: (x) =>
      r(x + 9, 0, W, 100) + r(x, 0, 33, S) + r(x, 100 - S, 70, S) + `M${x + 70} ${100 - S} L${x + 70} 72 L${x + 66.4} 72 C${x + 64} 86 ${x + 58} ${96} ${x + 48} ${100 - S} Z`,
  },
  T: {
    adv: 80,
    d: (x) =>
      r(x, 0, 80, S) +
      `M${x} 0 L${x + S} 0 L${x + S} 26 C${x + 5} 14 ${x + 12} ${S + 2} ${x + 22} ${S} Z` +
      `M${x + 80} 0 L${x + 80 - S} 0 L${x + 80 - S} 26 C${x + 75} 14 ${x + 68} ${S + 2} ${x + 58} ${S} Z` +
      r(x + 32.5, 0, W, 100) +
      r(x + 22, 100 - S, 36, S),
  },
};
// Optical spacing per pair (added to advance), tuned by eye.
const TRACK = 30;
const KERN = { VI: -10, IO: 0, OL: 0, LI: -8, IT: 0 };

export function wordmarkPaths() {
  const word = "VIOLIT";
  let x = 4;
  let d = "";
  let oddD = "";
  for (let i = 0; i < word.length; i++) {
    const g = GLYPHS[word[i]];
    if (g.evenodd) oddD += g.d(x);
    else d += g.d(x);
    const pair = word[i] + (word[i + 1] ?? "");
    x += g.adv + (i < word.length - 1 ? TRACK + (KERN[pair] ?? 0) : 0);
  }
  return { d, oddD, width: x + 4 };
}

export function wordmarkSvg(fill = COLORS.cream) {
  const { d, oddD, width } = wordmarkPaths();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -4 ${width} 110"><g fill="${fill}"><path d="${d}"/><path fill-rule="evenodd" d="${oddD}"/></g></svg>`;
}

/** Horizontal lockup: mark | wordmark (+ optional tagline). */
export function lockupHorizontalSvg({ onLight = false, tagline = true } = {}) {
  const { d, oddD, width } = wordmarkPaths();
  const text = onLight ? COLORS.night : COLORS.cream;
  const pal = onLight ? PAL.light : PAL.dark;
  const mk = 220; // tilted violin needs a larger box to look optically equal to the caps
  const gap = 30;
  const wx = mk + gap;
  const total = wx + width;
  const tag = tagline
    ? `<text x="${wx + 4}" y="146" font-family="Georgia, 'Times New Roman', serif" font-size="19" letter-spacing="9.5" fill="${onLight ? COLORS.goldDeep : COLORS.gold}">VIOLIN ACADEMY</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -50 ${total} ${tagline ? 215 : 180}">
  
  <g transform="translate(6 -60) scale(${mk / 512})">${markShapes(pal)}</g>
  <g transform="translate(${wx} 12)" fill="${text}"><path d="${d}"/><path fill-rule="evenodd" d="${oddD}"/></g>
  ${tag}
</svg>`;
}

/** Stacked lockup: mark above wordmark. */
export function lockupStackedSvg({ onLight = false } = {}) {
  const { d, oddD, width } = wordmarkPaths();
  const text = onLight ? COLORS.night : COLORS.cream;
  const pal = onLight ? PAL.light : PAL.dark;
  const W2 = Math.max(width, 300) + 40;
  const mk = 220;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W2} 400">
  
  <g transform="translate(${(W2 - mk) / 2} 0) scale(${mk / 512})">${markShapes(pal)}</g>
  <g transform="translate(${(W2 - width) / 2} 250)" fill="${text}"><path d="${d}"/><path fill-rule="evenodd" d="${oddD}"/></g>
  <text x="${W2 / 2}" y="388" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="19" letter-spacing="9.5" fill="${onLight ? COLORS.goldDeep : COLORS.gold}">VIOLIN ACADEMY</text>
</svg>`;
}

const files = {
  "violit-mark.svg": markSvg("dark"), "violit-mark-onlight.svg": markSvg("light"), "violit-mark-mono-night.svg": markSvg("mono-night"), "violit-mark-mono-cream.svg": markSvg("mono-cream"),
  "violit-app-icon.svg": appIconSvg(),
  "violit-app-icon-maskable.svg": appIconSvg({ maskable: true }),
  "violit-favicon.svg": faviconSvg(),
  "violit-wordmark-light.svg": wordmarkSvg(COLORS.cream),
  "violit-wordmark-dark.svg": wordmarkSvg(COLORS.night),
  "violit-lockup-horizontal.svg": lockupHorizontalSvg(),
  "violit-lockup-horizontal-onlight.svg": lockupHorizontalSvg({ onLight: true }),
  "violit-lockup-header.svg": lockupHorizontalSvg({ tagline: false }),
  "violit-lockup-stacked.svg": lockupStackedSvg(),
  "violit-lockup-stacked-onlight.svg": lockupStackedSvg({ onLight: true }),
};
for (const [name, svg] of Object.entries(files)) writeFileSync(join(OUT, name), svg + "\n");
writeFileSync(join(OUT, "colors.json"), JSON.stringify(COLORS, null, 2) + "\n");
console.log("wrote", Object.keys(files).length, "svg files");
