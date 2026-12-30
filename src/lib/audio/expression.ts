/** Cách diễn tấu của bè đàn dây trong hòa tấu: rung ngón, kỹ thuật tay phải, láy, vuốt, bồi âm, hãm tiếng. */
import type { Song } from "@/content/songs";

export type StringPart = "violin" | "viola" | "cello";
/** Bộ bản thu dùng cho một nốt. */
export type Art = "arco" | "pizz" | "spic" | "trem";
export const TECHNIQUES = ["arco", "auto", "pizz", "spic", "trem", "trill", "harm"] as const;
export type Technique = (typeof TECHNIQUES)[number];
export type Style = { /** 0 tắt, 1 nhẹ, 2 vừa, 3 đậm */ vibrato: 0 | 1 | 2 | 3; /** Vuốt ngón giữa hai nốt nối liền */ slides: boolean; /** Gắn miếng hãm tiếng */ mute: boolean } & Record<StringPart, Technique>;

export const DEFAULT_STYLE: Style = { vibrato: 2, slides: false, mute: false, violin: "arco", viola: "arco", cello: "arco" };

/** Cách chơi của riêng một nốt. */
export type Expr = {
  art: Art;
  /** Độ rung mỗi bên (cent) */
  vib?: number;
  /** Số lần rung mỗi giây */
  rate?: number;
  /** Láy với nốt trên, cách ngần này nửa cung */
  trill?: number;
  /** Vuốt vào từ nốt trước, cách ngần này nửa cung (dương là từ trên xuống) */
  glide?: number;
  harm?: boolean;
  mute?: boolean;
};

/* ---------------- Lựa chọn của người dùng ---------------- */

const KEY = "violit-style";
let current: Style | null = null;

/** Bỏ mọi giá trị lạ, để bản lưu cũ hoặc hỏng không làm hỏng tiếng. */
export function cleanStyle(raw: unknown): Style {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const tech = (k: StringPart): Technique => (TECHNIQUES.includes(r[k] as Technique) ? (r[k] as Technique) : DEFAULT_STYLE[k]);
  return {
    vibrato: [0, 1, 2, 3].includes(r.vibrato as number) ? (r.vibrato as Style["vibrato"]) : DEFAULT_STYLE.vibrato,
    slides: r.slides === true,
    mute: r.mute === true,
    violin: tech("violin"),
    viola: tech("viola"),
    cello: tech("cello"),
  };
}

export function getStyle(): Style {
  if (current) return current;
  if (typeof localStorage === "undefined") return DEFAULT_STYLE;
  try {
    current = cleanStyle(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    current = DEFAULT_STYLE;
  }
  return current;
}

export function setStyle(s: Style) {
  current = cleanStyle(s);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* trình duyệt chặn lưu trữ: chỉ giữ trong phiên này */
  }
}

/* ---------------- Theo bài ---------------- */

/** Bài mà bản gốc hoặc lối diễn quen thuộc có kỹ thuật riêng. Hai giá trị: nửa đầu và nửa sau của bài. */
const BY_SONG: Record<string, Partial<Record<StringPart, Art | readonly [Art, Art]>>> = {
  "vivaldi-winter": { viola: "pizz", cello: "pizz" },
  "haydn-serenade": { viola: "pizz", cello: "pizz" },
  "bach-air": { cello: "pizz" },
  "mountain-king": { violin: ["pizz", "spic"], viola: ["pizz", "trem"], cello: ["pizz", "spic"] },
  "tchaikovsky-sugar-plum": { violin: "pizz", viola: "pizz", cello: "pizz" },
  "vivaldi-summer": { viola: "trem", cello: "trem" },
  "bizet-habanera": { viola: "pizz", cello: "pizz" },
  "rossini-william-tell": { violin: "spic", viola: "spic", cello: "spic" },
  "offenbach-cancan": { violin: "spic", viola: "spic", cello: "spic" },
  "schubert-serenade": { viola: "pizz", cello: "pizz" },
};

type Note = { t: number; dur: number; midi: number; ring?: number; tied?: boolean; slur?: boolean; x?: Expr };
type Parts = Record<StringPart, Note[]> & { spb: number; total: number };

/** Nốt ngắn hơn ngần này (giây) thì tay không kịp rung. */
const VIB_MIN = 0.3;
const DEPTH = [0, 10, 18, 28];
/** Dây trầm nhất để buông thì không rung ngón được. */
const OPEN: Record<StringPart, number> = { violin: 55, viola: 48, cello: 36 };
/** Cả bè viola và cello cùng kéo nên độ rung chung nghe nhỏ hơn đàn độc tấu. */
const SHARE: Record<StringPart, number> = { violin: 1, viola: 0.6, cello: 0.6 };
const RATE: Record<StringPart, number> = { violin: 5.7, viola: 5.3, cello: 5 };

const long = (n: Note) => n.ring ?? n.dur;

/** Kỹ thuật tự chọn cho một nốt khi để "Theo bài". */
function autoArt(part: StringPart, notes: Note[], i: number, song: Pick<Song, "id" | "piano" | "bpm">, tl: Parts): Art {
  const n = notes[i];
  const rule = BY_SONG[song.id]?.[part];
  if (rule) return typeof rule === "string" ? rule : rule[n.t < tl.total / 2 ? 0 : 1];
  if (part === "cello") {
    // Bè trầm của điệu valse, và bè trầm đi từng phách ở bài nhanh, thường được gảy
    return long(n) <= tl.spb * 1.05 && (song.piano === "waltz" || song.bpm >= 100) ? "pizz" : "arco";
  }
  if (part === "violin") {
    // Chuỗi nốt nhanh, rời nhau và lặp lại hoặc nhảy xa: nảy vĩ
    const quick = (k: number) => !!notes[k] && !notes[k].tied && !notes[k].slur && long(notes[k]) < 0.24;
    const jump = (k: number) => !!notes[k] && !!notes[k - 1] && (notes[k].midi === notes[k - 1].midi || Math.abs(notes[k].midi - notes[k - 1].midi) >= 5);
    return quick(i) && ((quick(i + 1) && jump(i + 1)) || (quick(i - 1) && jump(i))) ? "spic" : "arco";
  }
  return "arco";
}

/** Ghi cách chơi vào từng nốt của ba bè đàn dây. */
export function express(tl: Parts, song: Pick<Song, "id" | "piano" | "bpm">, style: Style): void {
  // Láy lên nốt kế trên trong giọng của bài: xem nốt cách nửa cung hay cả cung được dùng nhiều hơn
  const used = new Map<number, number>();
  for (const n of tl.violin) used.set(n.midi % 12, (used.get(n.midi % 12) ?? 0) + 1);
  const upper = (m: number) => ((used.get((m + 1) % 12) ?? 0) > (used.get((m + 2) % 12) ?? 0) ? 1 : 2);
  for (const part of ["violin", "viola", "cello"] as const) {
    const notes = tl[part];
    const tech = style[part];
    let prev: Note | null = null;
    notes.forEach((n, i) => {
      if (n.tied) return;
      const len = long(n);
      let art: Art = tech === "auto" ? autoArt(part, notes, i, song, tl) : tech === "trill" || tech === "harm" ? "arco" : tech;
      // Nốt quá ngắn không kịp rung vĩ
      if (art === "trem" && len < 0.3) art = "arco";
      const x: Expr = { art };
      if (art === "arco") {
        if (tech === "harm") x.harm = true;
        else if (tech === "trill" && len >= 0.45) x.trill = upper(n.midi);
        else if (style.vibrato && len >= VIB_MIN && n.midi !== OPEN[part]) {
          x.vib = DEPTH[style.vibrato] * SHARE[part] * Math.min(1, 0.55 + ((len - VIB_MIN) / 0.5) * 0.45);
          x.rate = RATE[part];
        }
        const step = prev ? prev.midi - n.midi : 0;
        if (style.slides && n.slur && len >= 0.3 && Math.abs(step) >= 3 && Math.abs(step) <= 9) x.glide = Math.max(-4, Math.min(4, step));
      }
      if (style.mute) x.mute = true;
      n.x = x;
      prev = n;
    });
  }
}

/* ---------------- Đường cao độ ---------------- */

/** Số điểm mỗi giây của đường cao độ. */
export const CURVE_RATE = 100;
const ease = (v: number) => {
  const k = Math.max(0, Math.min(1, v));
  return k * k * (3 - 2 * k);
};

/**
 * Tốc độ đọc bản thu theo thời gian (nhân với `base`) và độ to đi kèm, cho nốt có rung, láy hoặc vuốt.
 * Người chơi vào nốt thẳng rồi mới rung dần, và không lần nào rung giống lần nào.
 */
export function curves(x: Expr, duration: number, tail: number, base: number, linked = false, rand: () => number = Math.random): { rate: Float32Array; gain: Float32Array | null } | null {
  if (!x.vib && !x.trill && !x.glide) return null;
  const n = Math.max(2, Math.ceil((duration + tail) * CURVE_RATE) + 1);
  const rate = new Float32Array(n);
  const gain = x.vib ? new Float32Array(n) : null;
  const speed = (x.rate ?? 5.5) * (0.95 + rand() * 0.1);
  const depth = (x.vib ?? 0) * (0.9 + rand() * 0.2);
  const wait = Math.min(linked ? 0.08 : 0.17, duration * 0.3);
  const drift = rand() * 6;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / CURVE_RATE;
    let cents = 0;
    if (x.vib) {
      const on = ease((t - wait) / 0.28);
      const s = Math.sin(phase);
      // Ngón rung lùi về phía thấp nhiều hơn
      cents += depth * on * (s - 0.12);
      gain![i] = 1 + 0.0025 * depth * on * s;
      if (t > wait) phase += (2 * Math.PI * speed * (1 + 0.04 * Math.sin(1.9 * t + drift))) / CURVE_RATE;
    }
    if (x.glide) cents += x.glide * 100 * (1 - ease(t / 0.1));
    if (x.trill && t > 0.1 && t < duration - 0.12) {
      const beat = (t - 0.1) * Math.min(7.5, 5.5 + t);
      if (Math.floor(beat * 2) % 2 === 0) cents += x.trill * 100;
    }
    rate[i] = base * 2 ** (cents / 1200);
  }
  return { rate, gain };
}
