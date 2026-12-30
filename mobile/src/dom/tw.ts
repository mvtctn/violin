/**
 * Đổi lớp Tailwind của web thành style của React Native. Chỉ hỗ trợ các lớp mà màn hình học viên đang dùng;
 * lớp chỉ có nghĩa trên trình duyệt (hover, cursor, transition…) được bỏ qua.
 */
import { Platform } from "react-native";

export type Style = Record<string, unknown>;
/** Chiều cao thanh dưới, chưa tính vùng an toàn. */
/** Góc của mọi nút có chữ, giống nhau trên iPhone và Android. */
export const BTN_RADIUS = 14;
export const TAB_BAR = Platform.OS === "ios" ? 56 : 72;
export type Env = { w: number; h: number; light: boolean; disabled: boolean };
export type Track = { fr: number; min?: number } | { px: number } | { auto: true; max?: number; min?: number };
export type Resolved = {
  box: Style;
  text: Style;
  display: "block" | "flex" | "grid" | "inline" | "inline-flex" | "none";
  cols?: Track[];
  rows?: Track[];
  fixedText?: boolean;
  span?: number;
  divide?: string;
  lines?: number;
  srOnly?: boolean;
  scrollX?: boolean;
  scrollY?: boolean;
  fixed?: boolean;
  /** Kích thước cho svg con: `[&>svg]:h-full` */
  svg?: Style;
  stroke?: string;
  fill?: string;
};

/** Vùng tai thỏ và thanh điều hướng của máy; màn hình gốc cập nhật. */
export const insets = { top: 0, bottom: 0 };
export function setInsets(top: number, bottom: number) {
  if (insets.top === top && insets.bottom === bottom) return;
  Object.assign(insets, { top, bottom });
  cache.clear();
}

const DARK: Record<string, string> = {
  ink: "#0D0912", night: "#171020", plum: "#2A1B37", cream: "#F6EDDF", muted: "#b8ab9b", gold: "#CFA55B", "gold-deep": "#9C7432",
  "gold-light": "#EED9A4", amber: "#C98A2E", wood: "#9c4f26", rose: "#C55D8A", teal: "#5FB3A1",
};
const LIGHT: Record<string, string> = {
  ink: "#FAF6EE", night: "#FFFFFF", plum: "#F1E9DC", cream: "#1F1727", muted: "#5F5347", gold: "#875E19", "gold-deep": "#7B5614",
  "gold-light": "#7B5614", amber: "#A66E1B", wood: "#8C411C", rose: "#A63A69", teal: "#1A6F5F",
};
const FIXED: Record<string, string> = {
  white: "#ffffff", black: "#000000", transparent: "transparent", current: "currentColor",
  "red-200": "#fecaca", "red-300": "#fca5a5", "red-400": "#f87171", "red-500": "#ef4444", "red-600": "#dc2626", "red-950": "#450a0a",
  "amber-600": "#d97706", "amber-700": "#b45309", "slate-200": "#e2e8f0", "slate-300": "#cbd5e1", "stone-900": "#1c1917",
  "purple-400": "#c084fc", "sky-400": "#38bdf8", "emerald-400": "#34d399",
};
export const palette = (light: boolean) => (light ? LIGHT : DARK);

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, "0");
function alpha(color: string, a: number): string {
  if (color === "transparent") return color;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
  if (!m) return color;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return a >= 1 ? `#${h}` : `#${h}${hex2(a)}`;
}
const rgb = (c: string) => {
  const h = alpha(c, 1).slice(1, 7);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};

/** Đổi `var(--color-gold)` và `color-mix(in srgb, A 55%, B)` thành mã màu thường. */
export function cssColor(v: string, light: boolean): string {
  let s = v.replace(/var\(--color-([a-z-]+)\)/g, (_, k: string) => palette(light)[k] ?? "#888888");
  const mix = /^color-mix\(in \w+,\s*([^,]+?)\s+(\d+(?:\.\d+)?)%,\s*([^)]+?)\)$/.exec(s);
  if (mix) {
    const p = Number(mix[2]) / 100;
    if (mix[3].trim() === "transparent") s = alpha(mix[1].trim(), p);
    else {
      const [a, b] = [rgb(mix[1].trim()), rgb(mix[3].trim())];
      s = "#" + a.map((x, i) => hex2((x * p + b[i] * (1 - p)) / 255)).join("");
    }
  }
  return s;
}

function color(token: string, light: boolean): string | null {
  const m = /^(\[[^\]]+\]|[a-z]+(?:-[a-z]+)?(?:-\d+)?)(?:\/(\[[\d.]+\]|\d+))?$/.exec(token);
  if (!m) return null;
  const a = m[2] === undefined ? 1 : m[2][0] === "[" ? Number(m[2].slice(1, -1)) : Number(m[2]) / 100;
  let base: string | undefined;
  if (m[1][0] === "[") {
    const v = m[1].slice(1, -1).replace(/_/g, " ");
    if (!/^#|^rgb|^var\(--color/.test(v)) return null;
    base = cssColor(v, light);
  } else base = palette(light)[m[1]] ?? FIXED[m[1]];
  return base ? alpha(base, a) : null;
}

/** Các quy tắc nền sáng trong globals.css: mảng màu tối viết cứng thành mảng sáng kèm chữ tối. */
const DARK_SURFACE = /^\[#(05030b|0d0912|0d0a12|110c16|140e19|16101c|171020|17111d)\]/i;
function lightBg(v: string): { bg: string; text?: string } | null {
  if (DARK_SURFACE.test(v)) return { bg: "#FAF6EE", text: LIGHT.cream };
  if (/^\[#2a1b37\]/i.test(v)) return { bg: "#FFFFFF", text: LIGHT.cream };
  if (/^\[#cfa55b\]$/i.test(v)) return { bg: LIGHT.gold, text: "#FFFFFF" };
  if (/^\[#5fb3a1\]$/i.test(v)) return { bg: LIGHT.teal, text: "#FFFFFF" };
  if (/^white\/(10|15|20|25)$/.test(v)) return { bg: "#1f172717" };
  if (v.startsWith("white/") || /^black\/(20|25|30|40)$/.test(v)) return { bg: "#1f17270d" };
  if (/^red-950\/(30|95)$|^red-500\/15$/.test(v)) return { bg: "#FEE2E2" };
  return null;
}
function lightText(v: string): string | null {
  if (/^\[#f6eddf\]/i.test(v) || /^cream\/(75|80|85|90)$/.test(v)) return LIGHT.cream;
  if (/^\[#eed9a4\]/i.test(v)) return "#7B5614";
  if (/^\[#cfa55b\]/i.test(v)) return LIGHT.gold;
  if (/^\[#5fb3a1\]$/i.test(v)) return LIGHT.teal;
  if (/^red-(200|300)$/.test(v)) return "#991B1B";
  return null;
}

const SCREENS: Record<string, number> = { xs: 480, sm: 640, md: 768, lg: 1024, xl: 1280 };
function applies(v: string, e: Env): boolean {
  if (v in SCREENS) return e.w >= SCREENS[v];
  if (v.startsWith("max-")) return e.w < (SCREENS[v.slice(4)] ?? 0);
  if (v === "short") return e.h <= 500;
  if (v === "tablet-fit") return e.w >= 768 && e.w < 1280 && e.h > 500 && e.w > e.h;
  if (v === "pointer-coarse") return true;
  if (v === "disabled") return e.disabled;
  return false;
}

const FONT: Record<string, [number, number]> = {
  xs: [14, 21], sm: [14, 21], base: [16, 25], lg: [18, 26], xl: [20, 28], "2xl": [24, 32], "3xl": [30, 36], "4xl": [36, 40], "5xl": [48, 48], "6xl": [60, 60], "7xl": [72, 72],
};
/** Quy tắc giao diện mục 5: chỉ có góc vuông, 14 và tròn hẳn; ô rất nhỏ (biểu đồ, thanh) giữ góc nhỏ. */
const RADIUS: Record<string, number> = { sm: 4, "": 4, md: 6, lg: 14, xl: 14, "2xl": 14, "3xl": 14, full: 999, none: 0 };
const MAXW: Record<string, number> = { xs: 320, sm: 384, md: 448, lg: 512, xl: 576, "2xl": 672, "3xl": 768, "4xl": 896, "5xl": 1024, "6xl": 1152, "7xl": 1280 };
const WEIGHT: Record<string, string> = { normal: "400", medium: "500", semibold: "600", bold: "700" };
const LEADING: Record<string, number> = { none: 1, tight: 1.25, snug: 1.375, normal: 1.5, relaxed: 1.625 };

/** Độ dài: `4` → 16, `1/2` → "50%", `[42vh]` → theo màn hình. */
export function length(v: string, e: Env): number | string | null {
  if (v === "full") return "100%";
  if (v === "px") return 1;
  if (v === "auto") return "auto";
  if (/^\d+(\.\d+)?$/.test(v)) return Number(v) * 4;
  const f = /^(\d+)\/(\d+)$/.exec(v);
  if (f) return `${(Number(f[1]) / Number(f[2])) * 100}%`;
  if (v[0] === "[" && v.endsWith("]")) return cssLength(v.slice(1, -1), e);
  return null;
}
export function cssLength(raw: string, e: Env): number | string | null {
  const s = raw.replace(/_/g, " ").replace(/calc\(56px\+env\(safe-area-inset-bottom\)\)/, `calc(${TAB_BAR}px+env(safe-area-inset-bottom))`).replace(/env\(safe-area-inset-bottom[^)]*\)/g, `${insets.bottom}px`).replace(/env\(safe-area-inset-top[^)]*\)|var\(--sat\)/g, `${insets.top}px`).replace(/env\([^)]*\)/g, "0px").trim();
  const one = /^(-?[\d.]+)(px|rem|em|dvh|vh|svh|vw|dvw|%)?$/.exec(s);
  if (one) {
    const n = Number(one[1]);
    const u = one[2] ?? "px";
    return u === "%" ? `${n}%` : u === "px" ? n : u === "rem" || u === "em" ? n * 16 : u.endsWith("h") ? (n / 100) * e.h : (n / 100) * e.w;
  }
  const fn = /^(min|max)\((.+)\)$/.exec(s);
  if (fn) {
    const parts = splitTop(fn[2], ",").map((p) => cssLength(p, e));
    const nums = parts.filter((p): p is number => typeof p === "number");
    return nums.length ? Math[fn[1] as "min" | "max"](...nums) : (parts[0] ?? null);
  }
  const clamp = /^clamp\((.+)\)$/.exec(s);
  if (clamp) {
    const [lo, mid, hi] = splitTop(clamp[1], ",").map((p) => cssLength(p, e));
    return typeof lo === "number" && typeof mid === "number" && typeof hi === "number" ? Math.max(lo, Math.min(hi, mid)) : null;
  }
  const calc = /^calc\((.+)\)$/.exec(s);
  if (calc) {
    const t = calc[1].replace(/([^\s(*/+-])([+-])(?=[\d(])/g, "$1 $2 ").split(/\s+([+-])\s+/);
    let sum = 0;
    let pct = false;
    for (let i = 0; i < t.length; i += 2) {
      const x = cssLength(t[i], e);
      if (typeof x === "string") pct = true;
      else if (x !== null) sum += t[i - 1] === "-" ? -x : x;
    }
    return pct ? "100%" : sum;
  }
  return null;
}
function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const c of s) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === sep && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  return [...out, cur.trim()].filter(Boolean);
}
export function tracks(tpl: string, e: Env): Track[] {
  return splitTop(tpl.replace(/_/g, " "), " ").flatMap((p): Track[] => {
    const rep = /^repeat\((\d+),\s*(.+)\)$/.exec(p);
    if (rep) return Array.from({ length: Number(rep[1]) }, () => tracks(rep[2], e)[0]);
    const mm = /^minmax\((.+),\s*(.+)\)$/.exec(p);
    if (mm) {
      const t = tracks(mm[2], e)[0];
      // Mức nhỏ nhất: 0 là hàng được phép co, số khác là giữ ít nhất chừng đó
      const min = mm[1].trim() === "0" ? 0 : cssLength(mm[1].replace(/,\s*[\d.]+%/, ""), e);
      return ["px" in t ? { auto: true, max: t.px } : { ...t, ...(typeof min === "number" && { min }) }];
    }
    if (p.endsWith("fr")) return [{ fr: Number(p.slice(0, -2)) }];
    if (p === "auto") return [{ auto: true }];
    const l = cssLength(p, e);
    return [typeof l === "number" ? { px: l } : { fr: 1 }];
  });
}

const SIDE: Record<string, string[]> = { "": [""], x: ["Horizontal"], y: ["Vertical"], t: ["Top"], b: ["Bottom"], l: ["Left"], r: ["Right"] };
const CORNER: Record<string, string[]> = { t: ["TopLeft", "TopRight"], b: ["BottomLeft", "BottomRight"], l: ["TopLeft", "BottomLeft"], r: ["TopRight", "BottomRight"], bl: ["BottomLeft"], br: ["BottomRight"], tl: ["TopLeft"], tr: ["TopRight"] };
const ALIGN: Record<string, string> = { start: "flex-start", end: "flex-end", center: "center", between: "space-between", around: "space-around", evenly: "space-evenly", stretch: "stretch", baseline: "baseline" };

/** Lớp dựng sẵn trong globals.css */
const NAMED: Record<string, (light: boolean) => { box?: Style; text?: Style; display?: Resolved["display"] }> = {
  "origin-left": () => ({ box: { transformOrigin: "0% 50%" } }), // thanh tiến trình kéo giãn từ mép trái
  // Khối nổi: màu phẳng, không viền. Khung không bấm được thì core.tsx bỏ hẳn, xem `frameless`.
  card: (l) => ({ box: { backgroundColor: l ? "#ffffff" : "#2A1B37", borderRadius: 14 } }),
  // Phòng hòa tấu: khuông nhạc là trung tâm, không nằm trong khung
  "stage-card": () => ({ box: { backgroundColor: "transparent", borderRadius: 0 } }),
  btn: () => ({
    box: { alignItems: "center", justifyContent: "center", gap: 8, borderRadius: BTN_RADIUS, paddingVertical: 14, paddingHorizontal: 24, maxWidth: "100%" },
    text: { fontSize: 16, fontWeight: "600", lineHeight: 24, textAlign: "center" },
    display: "inline-flex",
  }),
  "btn-gold": (l) => ({ box: { backgroundColor: palette(l).gold }, text: { color: l ? "#ffffff" : "#171020" } }),
  "btn-ghost": (l) => ({ box: { borderWidth: 1, borderColor: l ? "#1f172729" : "#ffffff26", ...(l && { backgroundColor: "#ffffffa6" }) }, text: { color: palette(l).cream } }),
  chip: (l) => ({
    box: { alignItems: "center", gap: 6, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 12, backgroundColor: l ? "#1f17270d" : "#ffffff12", borderWidth: 1, borderColor: "transparent" },
    text: { fontSize: 14, fontWeight: "500", lineHeight: 21 },
    display: "inline-flex",
  }),
  input: (l) => ({
    box: { width: "100%", borderRadius: 14, borderWidth: 1, borderColor: l ? "#1f17272e" : "#ffffff24", backgroundColor: l ? "#ffffff" : "#00000040", paddingVertical: 10, paddingHorizontal: 14 },
  }),
  "text-gradient": (l) => ({ text: { color: palette(l).cream } }),
  // Playfair Display từ cỡ 20 trở lên, nhỏ hơn thì vẫn là Be Vietnam Pro (xem nativeText)
  "font-display": () => ({ text: { fontFamily: "display" } }),
  "pb-safe": () => ({ box: { paddingBottom: insets.bottom } }),
  "btn-row": () => ({ box: { flexWrap: "wrap", width: "100%" } }),
};

type Out = Resolved & { from?: string; via?: string; to?: string; dir?: string; ring?: number; ringColor?: string; sunk?: boolean };

function one(c: string, o: Out, e: Env): boolean {
  const neg = c[0] === "-";
  const k = neg ? c.slice(1) : c;
  const B = o.box;
  const T = o.text;
  if (NAMED[k]) {
    const n = NAMED[k](e.light);
    Object.assign(B, n.box);
    Object.assign(T, n.text);
    if (n.display) o.display = n.display;
    return true;
  }
  switch (k) {
    case "flex": case "grid": case "inline-flex": case "block": o.display = k; return true;
    case "inline-block": case "inline-grid": o.display = "inline-flex"; return true;
    case "inline": o.display = "inline"; return true;
    case "hidden": o.display = "none"; return true;
    case "relative": case "sticky": B.position = "relative"; return true;
    case "absolute": B.position = "absolute"; return true;
    case "fixed": B.position = "absolute"; o.fixed = true; return true;
    case "flex-row": B.flexDirection = "row"; return true;
    case "flex-col": B.flexDirection = "column"; return true;
    case "flex-col-reverse": B.flexDirection = "column-reverse"; return true;
    case "flex-wrap": B.flexWrap = "wrap"; return true;
    case "flex-1": B.flexGrow = 1; B.flexShrink = 1; B.flexBasis = 0; return true;
    case "flex-none": B.flexGrow = 0; B.flexShrink = 0; B.flexBasis = "auto"; return true;
    case "flex-auto": B.flexGrow = 1; B.flexShrink = 1; B.flexBasis = "auto"; return true;
    case "grow": B.flexGrow = 1; return true;
    case "shrink": B.flexShrink = 1; return true;
    case "shrink-0": B.flexShrink = 0; return true;
    case "truncate": o.lines = 1; return true;
    case "whitespace-nowrap": o.lines = 1; B.flexShrink ??= 0; return true;
    case "uppercase": return true; // app không viết hoa cả dòng
    case "normal-case": T.textTransform = "none"; return true;
    case "italic": T.fontStyle = "italic"; return true;
    case "underline": T.textDecorationLine = "underline"; return true;
    case "tabular-nums": T.fontVariant = ["tabular-nums"]; return true;
    case "sr-only": o.srOnly = true; return true;
    case "overflow-hidden": B.overflow = "hidden"; return true;
    case "overflow-y-auto": case "overflow-auto": o.scrollY = true; return true;
    case "overflow-y-hidden": o.scrollY = false; B.overflow = "hidden"; return true;
    case "overflow-x-auto": o.scrollX = true; return true;
    case "pointer-events-none": B.pointerEvents = "none"; return true;
    case "place-items-center": B.alignItems = "center"; B.justifyContent = "center"; return true;
    case "aspect-square": B.aspectRatio = 1; return true;
    case "object-cover": B.objectFit = "cover"; return true;
    case "border": B.borderWidth = 1; return true;
    case "border-collapse": return true;
    case "ring-inset": return true;
    case "divide-y": o.divide ??= "#ffffff14"; return true;
    case "bg-transparent": B.backgroundColor = "transparent"; return true;
    case "fill-current": o.fill = "currentColor"; return true;
  }
  const m = /^([a-z]+(?:-[a-z]+)*?)-(\[.+\](?:\/\d+)?|\(.+\)|.+)$/.exec(k);
  if (!m) return false;
  // Tiền tố dài trước: min-w, max-h, gap-x, border-t…
  const parts = /^(min-w|min-h|max-w|max-h|gap-x|gap-y|space-x|space-y|grid-cols|grid-rows|col-span|inset-x|inset-y|bg-gradient-to|line-clamp|translate-x|translate-y|border-[tblrxy]|rounded-(?:bl|br|tl|tr|[tblr])|[a-z]+)(?:-(.+))?$/.exec(k);
  if (!parts) return false;
  const p = parts[1];
  const v = parts[2] ?? "";
  const len = () => {
    const l = length(v, e);
    return neg ? (typeof l === "number" ? -l : typeof l === "string" && l !== "auto" ? `-${l}` : l) : l;
  };
  const set = (key: string, x: unknown) => {
    if (x === null || x === undefined) return false;
    B[key] = x;
    return true;
  };
  const sp = /^([pm])([xytblr]?)$/.exec(p);
  if (sp) {
    if (v === "(--sat)") return set("paddingTop", insets.top);
    if (v[0] === "(") return true;
    const l = len();
    if (l === null) return false;
    for (const s of SIDE[sp[2]]) B[(sp[1] === "p" ? "padding" : "margin") + s] = l;
    // Cạnh riêng ghi đè cạnh chung giống thứ tự lớp của Tailwind
    return true;
  }
  switch (p) {
    case "w": return set("width", len());
    case "h": return set("height", v === "auto" ? undefined : len()) || v === "auto";
    case "size": return set("width", len()) && set("height", len());
    case "min-w": return v === "max" || v === "fit" ? true : set("minWidth", len());
    case "min-h": return set("minHeight", len());
    case "max-w": return v === "none" ? ((B.maxWidth = undefined), true) : set("maxWidth", MAXW[v] ?? len());
    case "max-h": return v === "none" ? ((B.maxHeight = undefined), true) : set("maxHeight", len());
    case "basis": return set("flexBasis", len());
    case "gap": return set("gap", len());
    case "gap-x": return set("columnGap", len());
    case "gap-y": return set("rowGap", len());
    case "space-y": return set("rowGap", len());
    case "space-x": return set("columnGap", len());
    case "top": case "left": case "right": case "bottom": return set(p, len());
    case "inset": { const l = len(); return set("top", l) && set("left", l) && set("right", l) && set("bottom", l); }
    case "inset-x": return set("left", len()) && set("right", len());
    case "inset-y": return set("top", len()) && set("bottom", len());
    case "z": return set("zIndex", Number(v));
    case "opacity": return set("opacity", Number(v) / 100);
    case "aspect": { const r = /^\[([\d.]+)\/([\d.]+)\]$/.exec(v); return r ? set("aspectRatio", Number(r[1]) / Number(r[2])) : false; }
    case "items": return set("alignItems", ALIGN[v]);
    case "justify": return set("justifyContent", ALIGN[v]);
    case "self": return set("alignSelf", ALIGN[v]);
    case "content": return set("alignContent", ALIGN[v]);
    case "order": return true;
    case "grid-rows": o.rows = v.startsWith("[") ? tracks(v.slice(1, -1), e) : undefined; return true;
    case "grid-cols": o.cols = /^\d+$/.test(v) ? Array.from({ length: Number(v) }, () => ({ fr: 1 })) : tracks(v.slice(1, -1), e); return true;
    case "grid-rows": return true;
    case "col-span": o.span = v === "full" ? 99 : Number(v); return true;
    case "line-clamp": o.lines = Number(v); return true;
    case "leading": T.lineHeight = undefined; T.leading = LEADING[v] ?? undefined; if (/^\d+$/.test(v)) T.lineHeight = Number(v) * 4; return v in LEADING || /^\d+$/.test(v);
    case "tracking": T.letterSpacing = { tight: -0.3, normal: 0, wide: 0, wider: 0, widest: 0 }[v] ?? 0; return true;
    case "font": if (v === "mono") T.fontFamily = "monospace"; else if (WEIGHT[v]) T.fontWeight = WEIGHT[v]; else if (v === "sans") T.fontFamily = undefined; else return false; return true;
    case "text": {
      if (/^(left|center|right)$/.test(v)) { T.textAlign = v; return true; }
      if (FONT[v]) { [T.fontSize, T.lineHeight] = FONT[v]; return true; }
      if (/^\[[\d.]+(px|rem)\]$/.test(v)) { T.fontSize = Math.max(13, Number(length(v, e))); T.lineHeight = undefined; T.leading = 1.5; return true; }
      // Nền vàng/xanh ở giao diện sáng luôn đi với chữ trắng
      if (o.fixedText) return color(v, e.light) !== null;
      const col = (e.light && lightText(v)) || color(v, e.light);
      if (col) T.color = col;
      return !!col;
    }
    case "bg": {
      if (v.startsWith("[radial-gradient") || v.startsWith("[linear-gradient")) { B.experimental_backgroundImage = v.slice(1, -1).replace(/_/g, " "); return true; }
      const lit = e.light ? lightBg(v) : null;
      if (lit?.text === "#FFFFFF") [T.color, o.fixedText] = [lit.text, true];
      else if (lit?.text) T.color ??= lit.text;
      // Ô tối nằm trong thẻ: nền màn hình cũng màu đó nên phải nổi lên một bậc
      if (/^\[#(171020|140e19|0d0912)\]$/i.test(v)) o.sunk = true;
      return set("backgroundColor", lit ? lit.bg : color(v, e.light));
    }
    case "bg-gradient-to": o.dir = v; return true;
    case "from": case "via": case "to": { const col = color(v, e.light); if (col) o[p] = col; return !!col; }
    case "border": case "border-t": case "border-b": case "border-l": case "border-r": case "border-x": case "border-y": {
      const sides = p === "border" ? [""] : p === "border-x" ? ["Left", "Right"] : p === "border-y" ? ["Top", "Bottom"] : [{ t: "Top", b: "Bottom", l: "Left", r: "Right" }[p[7]]!];
      if (v === "" || /^\d$/.test(v)) { for (const s of sides) B[`border${s}Width`] = v === "" ? 1 : Number(v); return true; }
      const col = e.light && v.startsWith("white/") ? "#1f172721" : color(v, e.light);
      return set("borderColor", col);
    }
    case "divide": o.divide = color(v, e.light) ?? o.divide; return true;
    case "rounded": { const r = v[0] === "[" ? length(v, e) : RADIUS[v]; return set("borderRadius", r); }
    case "ring": if (/^\d$/.test(v)) o.ring = Number(v); else o.ringColor = color(v, e.light) ?? undefined; return true;
    case "rotate": { const d = /^\[?(-?[\d.]+)/.exec(v); if (d) o.box.transform = [...((B.transform as object[]) ?? []), { rotate: `${neg ? "-" : ""}${d[1]}deg` }]; return !!d; }
    case "translate-x": case "translate-y": {
      const l = len();
      if (l === null) return false;
      o.box.transform = [...((B.transform as object[]) ?? []), p === "translate-x" ? { translateX: l } : { translateY: l }];
      return true;
    }
    case "scale": { const s = v[0] === "[" ? Number(v.slice(1, -1)) : Number(v) / 100; o.box.transform = [...((B.transform as object[]) ?? []), { scale: s }]; return true; }
    case "stroke": o.stroke = color(v, e.light) ?? undefined; return true;
    case "fill": o.fill = color(v, e.light) ?? undefined; return true;
  }
  const rc = /^rounded-(bl|br|tl|tr|[tblr])$/.exec(p);
  if (rc) {
    for (const s of CORNER[rc[1]]) B[`border${s}Radius`] = RADIUS[v] ?? 4;
    return true;
  }
  return false;
}

/** Lớp cố ý bỏ qua: chỉ có nghĩa trên trình duyệt hoặc là hiệu ứng trang trí. */
export const IGNORED =
  /^(cursor|transition|duration|ease|animate|backdrop|shadow|outline|select|touch|overscroll|accent|origin-(?!left$)|will|scroll|thin-scroll|eq-bar|is-playing|break|whitespace-(?!nowrap)|group|peer|list|overflow-x-hidden|vibrate|float-note|string-vib|woodgrain|fold|px-safe|mb-safe|isolate|appearance|resize|align|clear|caret|contents|\[content|\[contain|fill-box|bow|decoration|underline-offset|mix-blend|snap|antialiased|not-|table|row-span|normal-nums|lining|no-underline|inline-table)/;

const DIR: Record<string, string> = { r: "to right", l: "to left", t: "to top", b: "to bottom", br: "to bottom right", bl: "to bottom left", tr: "to top right", tl: "to top left" };
const cache = new Map<string, Resolved>();
export const unknownClasses = new Set<string>();

/** Lớp có tiền tố màn hình thắng lớp thường, lớp có `!` thắng tất cả, giống thứ tự CSS của Tailwind. */
export function resolve(className: string, e: Env): Resolved {
  const key = `${e.w}|${e.h}|${e.light ? 1 : 0}${e.disabled ? 1 : 0}|${className}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const o: Out = { box: {}, text: {}, display: "block" };
  const list = className.split(/\s+/).filter(Boolean).flatMap((raw) => {
    const seg = raw.split(/:(?![^[]*\])/);
    let cls = seg.pop()!;
    const imp = cls[0] === "!" || cls.endsWith("!");
    if (imp) cls = cls.replace(/^!|!$/g, "");
    if (seg.includes("[&>svg]")) {
      const s: Out = { box: {}, text: {}, display: "block" };
      one(cls, s, e);
      o.svg = { ...o.svg, ...s.box };
      return [];
    }
    if (!seg.every((v) => applies(v, e))) return [];
    const size = seg.reduce((a, v) => Math.max(a, SCREENS[v] ?? (v.startsWith("max-") ? 1 : 2000)), 0);
    const wide = /^(p|m)[xy]?-|^-?m[xy]?-|^(gap|inset|border|rounded)-/.test(cls) ? (/^-?[pm]-|^gap-\S|^inset-\d|^border-\d/.test(cls) ? 0 : /^-?[pm][xy]-/.test(cls) ? 1 : 2) : NAMED[cls] ? -1 : 2;
    return [{ cls, rank: (imp ? 1e6 : 0) + size * 10 + wide }];
  });
  list.sort((a, b) => a.rank - b.rank);
  for (const { cls } of list) if (!IGNORED.test(cls) && !one(cls, o, e) && !IGNORED.test(cls)) unknownClasses.add(cls);
  if (o.sunk && !/(^|\s)(relative|fixed|absolute|inset-0|h-full|min-h-0|h-\[)/.test(className)) o.box.backgroundColor = e.light ? "#ffffff" : "#2A1B37";
  // Màu phẳng thay cho chuyển màu; chỉ giữ lớp phủ đen để chữ trên hình còn đọc được
  if (o.dir && o.from && !/^#000000/.test(o.from)) o.box.backgroundColor = /^#f5d48a/i.test(o.from) ? "#CFA55B" : o.from;
  else if (o.dir && (o.from || o.to)) {
    const stops = [o.from ?? "transparent", ...(o.via ? [o.via] : []), o.to ?? (o.from ? alpha(o.from.slice(0, 7), 0) : "transparent")];
    // `transparent` là đen trong suốt: đổi sang chính màu bên cạnh để không bị xám
    const near = stops.find((s) => s !== "transparent") ?? "#000000";
    o.box.experimental_backgroundImage = `linear-gradient(${DIR[o.dir] ?? "to bottom"}, ${stops.map((s) => (s === "transparent" ? alpha(near.slice(0, 7), 0) : s)).join(", ")})`;
  }
  if (o.ring) o.box.boxShadow = `0 0 0 ${o.ring}px ${o.ringColor ?? "#CFA55B80"}`;
  if (cache.size > 6000) cache.clear();
  cache.set(key, o);
  return o;
}

const TEXT_KEYS = new Set(["color", "fontSize", "fontWeight", "fontFamily", "fontStyle", "lineHeight", "letterSpacing", "textAlign", "textTransform", "textDecorationLine", "fontVariant"]);
const DROP = new Set(["cursor", "transition", "animation", "animationDelay", "animationDuration", "touchAction", "userSelect", "WebkitUserSelect", "willChange", "WebkitTapHighlightColor", "scrollbarWidth", "outline", "backdropFilter", "gridTemplateRows", "whiteSpace", "transformBox", "writingMode", "contain", "overscrollBehavior", "WebkitTextStroke", "textShadow", "fontFeatureSettings", "clipPath", "listStyle", "accentColor", "mixBlendMode"]);

/** Thuộc tính `style` viết theo CSS → phần khung và phần chữ. */
export function inline(style: Style | undefined, e: Env): { box: Style; text: Style; cols?: Track[]; none?: boolean } {
  const box: Style = {};
  const text: Style = {};
  let cols: Track[] | undefined;
  let none = false;
  for (const [k, raw] of Object.entries(style ?? {})) {
    if (raw === undefined || raw === null || DROP.has(k) || k.startsWith("--")) continue;
    let v: unknown = raw;
    if (typeof v === "string") {
      v = /var\(--color|color-mix/.test(v) ? cssColor(v, e.light) : v;
      if (/^-?[\d.]+(px|rem|em|dvh|vh|vw|%)$|^(calc|min|max|clamp)\(/.test(v as string)) v = cssLength(v as string, e) ?? v;
      else if (/^-?[\d.]+$/.test(v as string)) v = Number(v);
    }
    if (k === "display") none = v === "none";
    else if (k === "gridTemplateColumns") cols = tracks(String(v), e);
    else if (k === "background" || k === "backgroundImage") {
      if (typeof v === "string" && v.includes("linear-gradient(135deg")) continue; // ô nền sau icon
      if (typeof v === "string" && v.includes("gradient(")) box.experimental_backgroundImage = v.replace(/var\(--color-([a-z-]+)\)/g, (_, c: string) => palette(e.light)[c] ?? "#888");
      else box.backgroundColor = v;
    } else if (k === "border" && typeof v === "string") {
      const b = /^([\d.]+)px (\w+) (.+)$/.exec(v);
      if (b) Object.assign(box, { borderWidth: Number(b[1]), borderStyle: b[2], borderColor: b[3] });
    } else if (k === "boxShadow") continue;
    else if (k === "inset") Object.assign(box, { top: v, left: v, right: v, bottom: v });
    else if (k === "paddingInline") box.paddingHorizontal = v;
    else if (k === "transformOrigin" || k === "transform") box[k] = v;
    else if (TEXT_KEYS.has(k)) text[k] = k === "fontWeight" ? String(v) : v;
    else box[k] = v;
  }
  return { box, text, cols, none };
}
