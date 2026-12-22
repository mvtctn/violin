/** Giai điệu + lựa chọn → bản hòa tấu 4 bè (violin, viola, piano, cello), dùng được ngay với bộ phát `Ensemble`. */
import type { Measure, PartNote, Song } from "@/content/songs";
import { chordMidis } from "@/lib/music";
import { detectKey, harmonize, keyLabel, mod12, spellMidi } from "./harmony";
import { MAX_BARS, VIOLIN_HIGH, VIOLIN_LOW, type ArrangeDoc, type ArrangeStyle, type MelodyNote, type MusicKey } from "./types";

const EPS = 1e-6;
const snap = (x: number) => Math.round(x * 4) / 4;

/** Xếp lại theo thời gian, bỏ chồng lấn (giai điệu đơn âm) và đưa về lưới 1/4 phách. */
export function normalizeNotes(notes: MelodyNote[]): MelodyNote[] {
  const out: MelodyNote[] = [];
  for (const n of [...notes].sort((a, b) => a.s - b.s)) {
    const cur = { s: Math.max(0, snap(n.s)), d: Math.max(0.25, snap(n.d)), m: Math.round(n.m) };
    const prev = out[out.length - 1];
    if (prev && cur.s <= prev.s + EPS) continue;
    if (prev && prev.s + prev.d > cur.s) prev.d = cur.s - prev.s;
    out.push(cur);
  }
  return out;
}

export const melodyBars = (notes: MelodyNote[], B: number) =>
  Math.max(1, Math.min(MAX_BARS, Math.ceil(Math.max(0, ...notes.map((n) => n.s + n.d)) / B - EPS)));

/** Đưa giai điệu vào tầm violin bằng cách dời nguyên quãng 8 (giọng nam trầm → quãng violin). */
export function fitToViolin(notes: MelodyNote[]): MelodyNote[] {
  if (!notes.length) return notes;
  const ms = notes.map((n) => n.m).sort((a, b) => a - b);
  let best = 0;
  let bestCost = Infinity;
  for (let k = -4; k <= 4; k++) {
    const out = ms.filter((m) => m + 12 * k < VIOLIN_LOW || m + 12 * k > VIOLIN_HIGH).length;
    const cost = out * 10 + Math.abs(ms[ms.length >> 1] + 12 * k - 72);
    if (cost < bestCost) {
      bestCost = cost;
      best = k;
    }
  }
  return notes.map((n) => {
    let m = n.m + 12 * best;
    while (m < VIOLIN_LOW) m += 12;
    while (m > VIOLIN_HIGH) m -= 12;
    return { ...n, m };
  });
}

export function transposeDoc(doc: ArrangeDoc, semitones: number): ArrangeDoc {
  return {
    ...doc,
    notes: fitToViolin(doc.notes.map((n) => ({ ...n, m: n.m + semitones }))),
    key: { ...doc.key, tonic: mod12(doc.key.tonic + semitones) },
    chords: {},
  };
}

/** Tông nhiều dây buông, dễ kéo: trưởng G D A C; thứ E A D G. Chọn tông gần nhất. */
export function easiestTranspose(key: MusicKey): number {
  const good = key.mode === "major" ? [7, 2, 9, 0] : [4, 9, 2, 7];
  return good
    .map((g) => {
      const d = mod12(g - key.tonic);
      return d > 6 ? d - 12 : d;
    })
    .reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));
}

export function defaultStyle(B: number, bpm: number): ArrangeStyle {
  if (B === 3) return "waltz";
  if (B === 2) return "folk";
  return bpm >= 112 ? "folk" : "ballad";
}

export function newDoc(notes: MelodyNote[], bpm: number, beatsPerBar: ArrangeDoc["beatsPerBar"]): ArrangeDoc {
  const fitted = fitToViolin(normalizeNotes(notes));
  return { v: 1, notes: fitted, bpm, beatsPerBar, key: detectKey(fitted), style: defaultStyle(beatsPerBar, bpm), intro: true, repeat: true, chords: {} };
}

/** Nhân đôi / chia đôi nhịp khi máy nghe nhầm phách. */
export function scaleTempo(doc: ArrangeDoc, factor: 2 | 0.5): ArrangeDoc {
  return {
    ...doc,
    bpm: Math.max(40, Math.min(200, Math.round(doc.bpm * factor))),
    notes: normalizeNotes(doc.notes.map((n) => ({ ...n, s: n.s * factor, d: n.d * factor }))),
    chords: {},
  };
}

/** Dời vạch nhịp: đẩy giai điệu sang phải/trái `beats` phách. */
export function shiftBars(doc: ArrangeDoc, beats: number): ArrangeDoc {
  const B = doc.beatsPerBar;
  let off = beats;
  const first = doc.notes[0]?.s ?? 0;
  while (first + off < 0) off += B;
  while (first + off >= B) off -= B;
  return { ...doc, notes: doc.notes.map((n) => ({ ...n, s: n.s + off })), chords: {} };
}

const NOTATABLE = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
/** Tách trường độ thành các hình nốt viết được. */
export function splitBeats(d: number): number[] {
  const out: number[] = [];
  let r = snap(d);
  while (r > EPS) {
    const x = NOTATABLE.find((v) => v <= r + EPS)!;
    out.push(x);
    r -= x;
  }
  return out;
}

/** Chuỗi "A4:1 B4:0.5~ R:1" cho từng ô nhịp; "~" = nối (tie) sang nốt sau. */
function melodyMeasures(notes: MelodyNote[], bars: number, B: number, key: MusicKey): string[] {
  const rows: string[][] = Array.from({ length: bars }, () => []);
  const put = (from: number, to: number, name: string | null) => {
    let p = from;
    while (p < to - EPS) {
      const bar = Math.floor(p / B + EPS);
      if (bar >= bars) return;
      const end = Math.min(to, (bar + 1) * B);
      for (const x of splitBeats(end - p)) {
        p += x;
        const tie = name && p < to - EPS && p < bars * B - EPS;
        rows[bar].push(`${name ?? "R"}:${x}${tie ? "~" : ""}`);
      }
    }
  };
  let cur = 0;
  for (const n of notes) {
    if (n.s > cur) put(cur, n.s, null);
    put(n.s, n.s + n.d, spellMidi(n.m, key));
    cur = n.s + n.d;
  }
  put(cur, bars * B, null);
  return rows.map((r) => r.join(" "));
}

/** Hợp âm thế bấm gần nhất với thế trước, trong khoảng [lo, hi]. */
function voicing(pcs: number[], prev: number[] | null, lo: number, hi: number): number[] {
  const target = prev ? prev.reduce((a, b) => a + b, 0) / prev.length : (lo + hi) / 2;
  let best: number[] = [];
  let cost = Infinity;
  for (let inv = 0; inv < pcs.length; inv++) {
    const order = [...pcs.slice(inv), ...pcs.slice(0, inv)];
    for (let base = lo; base < lo + 12; base++) {
      if (mod12(base) !== order[0]) continue;
      const v = [base];
      for (const pc of order.slice(1)) {
        let m = v[v.length - 1] + 1;
        while (mod12(m) !== pc) m++;
        v.push(m);
      }
      if (v[v.length - 1] > hi) continue;
      const c = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - target);
      if (c < cost) {
        cost = c;
        best = v;
      }
    }
  }
  return best.length ? best : pcs.map((pc) => lo + mod12(pc - lo)).sort((a, b) => a - b);
}

const nearest = (pc: number, ref: number, lo: number, hi: number) => {
  let best = lo + mod12(pc - lo);
  for (let m = best; m <= hi; m += 12) if (Math.abs(m - ref) < Math.abs(best - ref)) best = m;
  return best;
};

type ChordSpan = { s: number; d: number; pcs: number[]; pass: number; last: boolean; bar: number };
type Parts = NonNullable<Song["parts"]>;

function buildParts(spans: ChordSpan[], melody: MelodyNote[], style: ArrangeStyle, B: number, bpm: number, total: number): Parts {
  const viola: PartNote[] = [];
  const cello: PartNote[] = [];
  const piano: PartNote[] = [];
  const add = (p: PartNote[], s: number, d: number, m: number, v: number, h?: "L" | "R") => {
    if (s < total - EPS) p.push({ s, d: Math.min(d, total - s), m, v, ...(h ? { h } : {}) });
  };
  // Mẫu âm đàn dây dài ~3 giây: nốt ngân hơn thế phải đổi vĩ
  const maxBow = Math.max(1, Math.floor((2.9 * bpm) / 60));
  const sustain = (p: PartNote[], s: number, d: number, m: number, v: number) => {
    for (let x = 0; x < d - EPS; x += maxBow) add(p, s + x, Math.min(maxBow, d - x), m, v);
  };

  let prevVoice: number[] | null = null;
  let prevBass = 43;
  let prevViola = 62;

  spans.forEach((sp, i) => {
    const { s, d, pcs, last } = sp;
    const full = sp.pass > 0;
    const root = pcs[0];
    const fifth = pcs[2] ?? pcs[0];
    const third = pcs[1] ?? pcs[0];
    const boost = full ? 8 : 0;
    const v3 = voicing(pcs.length > 3 ? [pcs[0], pcs[1], pcs[3]] : pcs, prevVoice, 57, 77);
    prevVoice = v3;
    const bass = nearest(root, prevBass, 36, 52);
    prevBass = bass;
    const bass5 = nearest(fifth, bass + 7, 36, 57);
    const lh = bass < 41 ? bass + 12 : bass;

    // Viola: bè trong, đi gần nốt trước, nằm dưới giai điệu
    const lows = melody.filter((n) => n.s < s + d && n.s + n.d > s).map((n) => n.m);
    const ceil = Math.max(55, Math.min(69, lows.length ? Math.min(...lows) - 1 : 69));
    const inner = pcs.length > 3 ? [pcs[3], third] : [third, fifth, root];
    const vla = inner.map((pc) => nearest(pc, prevViola, 50, ceil)).reduce((a, b, k) => (Math.abs(b - prevViola) + k * 0.9 < Math.abs(a - prevViola) ? b : a));
    prevViola = vla;

    if (last) {
      sustain(cello, s, d, bass, 80);
      sustain(viola, s, d, vla, 70);
      add(piano, s, d, lh, 76, "L");
      for (const m of v3) add(piano, s, d, m, 70, "R");
      return;
    }

    // Viola lượt 2 thêm chuyển động ở giữa hợp âm
    const vla2 = nearest(vla % 12 === fifth ? third : fifth, vla, 50, ceil);
    if (full && d >= 2 && vla2 !== vla) {
      const h = Math.floor(d / 2) || 1;
      sustain(viola, s, h, vla, 70);
      sustain(viola, s + h, d - h, vla2, 66);
    } else sustain(viola, s, d, vla, 64);

    if (style === "waltz") {
      sustain(cello, s, full && d >= 3 ? d - 1 : d, bass, 78 + boost);
      if (full && d >= 3) add(cello, s + d - 1, 1, bass5, 68);
      add(piano, s, 1, lh, 72 + boost, "L");
      for (let k = 1; k < d; k++) for (const m of v3) add(piano, s + k, 0.75, m, 54 + boost, "R");
    } else if (style === "classical") {
      if (d >= 2) {
        sustain(cello, s, d / 2, bass, 76 + boost);
        sustain(cello, s + d / 2, d / 2, full ? bass5 : bass, 70 + boost);
      } else add(cello, s, d, bass, 76 + boost);
      const pat = [v3[0], v3[2] ?? v3[1], v3[1], v3[2] ?? v3[1]];
      for (let k = 0; k < d * 2; k++) add(piano, s + k * 0.5, 0.5, pat[k % 4], (k % 4 === 0 ? 66 : 54) + boost, "R");
      if (full) add(piano, s, d, lh, 64, "L");
    } else if (style === "baroque") {
      const nextRoot = spans[i + 1]?.pcs[0] ?? root;
      const goal = nearest(nextRoot, bass, 36, 52);
      const walk = d >= 4 ? [bass, nearest(third, bass + 4, 36, 57), bass5, goal > bass5 ? goal - 1 : goal + 2] : d === 3 ? [bass, nearest(third, bass + 4, 36, 57), bass5] : d === 2 ? [bass, bass5] : [bass];
      walk.forEach((m, k) => add(cello, s + k, 1, m, (k === 0 ? 80 : 70) + boost));
      add(piano, s, d, lh, 62, "L");
      for (let k = 0; k < d; k += full ? 1 : 2) for (const m of v3) add(piano, s + k, Math.min(full ? 1 : 2, d - k), m, (k === 0 ? 64 : 56) + boost, "R");
    } else if (style === "folk") {
      for (let k = 0; k < d; k++) {
        if (k % 2 === 0) {
          const alt = (sp.s % B) + k >= 2 || (k > 0 && k % 4 === 2);
          add(cello, s + k, full ? 1 : 0.75, alt ? bass5 : bass, 78 + boost);
          add(piano, s + k, 0.75, alt ? nearest(fifth, lh, 41, 60) : lh, 68 + boost, "L");
        } else {
          for (const m of v3) add(piano, s + k, 0.5, m, 58 + boost, "R");
          if (full) for (const m of v3) add(piano, s + k + 0.5, 0.5, m, 50, "R");
        }
      }
    } else {
      // ballad: rải hợp âm rộng bằng móc đơn
      if (full && d >= 4) {
        sustain(cello, s, d / 2, bass, 80 + boost);
        sustain(cello, s + d / 2, d / 2, bass5, 74 + boost);
      } else sustain(cello, s, d, bass, 74 + boost);
      add(piano, s, d, lh, 66 + boost, "L");
      const up = [v3[0], v3[1], v3[2] ?? v3[1], v3[1]];
      for (let k = 1; k < d * 2; k++) add(piano, s + k * 0.5, 0.5, up[(k - 1) % 4], 52 + boost, "R");
      if (full) for (const m of v3.slice(1)) add(piano, s, 0.5, m, 58, "R");
    }
  });
  return { viola, piano, cello };
}

const PIANO_FOR: Record<ArrangeStyle, Song["piano"]> = { ballad: "arpeggio", waltz: "waltz", classical: "alberti", baroque: "harpsichord", folk: "block" };

export type Arrangement = {
  song: Song;
  key: MusicKey;
  /** Hợp âm từng ô nhịp của giai điệu (chưa tính dạo đầu / lặp). */
  chords: string[];
  introBars: number;
};

export function arrange(doc: ArrangeDoc, meta: { id?: string; title: string; composer: string; description?: string }): Arrangement {
  const B = doc.beatsPerBar;
  const { key } = doc;
  const melody = normalizeNotes(doc.notes);
  const bars = melodyBars(melody, B);
  const auto = harmonize(melody, bars, B, key);
  const chords = auto.map((c, i) => {
    const pick = doc.chords[String(i)];
    return pick && pick.split(" ").every((x) => chordMidis(x).length) ? pick : c;
  });

  const tonic = keyLabel(key);
  const introBars = doc.intro ? 2 : 0;
  const passes = doc.repeat ? 2 : 1;
  // Dạo đầu: chủ → át 7, dẫn vào giai điệu
  const dominant = spellMidi(key.tonic + 60 + 7, key).replace(/-?\d$/, "") + "7";
  const chordRow = [...(doc.intro ? [tonic, dominant] : []), ...Array.from({ length: passes }, () => chords).flat()];

  const placed: MelodyNote[] = [];
  for (let p = 0; p < passes; p++) {
    const off = (introBars + p * bars) * B;
    for (const n of melody) if (n.s < bars * B) placed.push({ s: n.s + off, d: Math.min(n.d, bars * B - n.s), m: n.m });
  }
  const totalBars = chordRow.length;
  // Nốt cuối ngân hết ô nhịp để kết cùng cả nhóm
  const end = placed[placed.length - 1];
  if (end) end.d = Math.max(end.d, Math.ceil((end.s + end.d) / B - EPS) * B - end.s);

  const rows = melodyMeasures(placed, totalBars, B, key);
  const measures: Measure[] = rows.map((n, i) => ({ n, c: chordRow[i] }));

  const spans: ChordSpan[] = [];
  chordRow.forEach((c, bar) => {
    const list = c.split(" ");
    const w = B / list.length;
    list.forEach((sym, k) => {
      const pcs = chordMidis(sym).map(mod12);
      if (!pcs.length) return;
      const pass = bar < introBars ? 0 : Math.floor((bar - introBars) / bars);
      spans.push({ s: bar * B + k * w, d: w, pcs, pass, last: bar === totalBars - 1, bar });
    });
  });

  return {
    key,
    chords,
    introBars,
    song: {
      id: meta.id ?? "arrangement",
      title: meta.title,
      composer: meta.composer,
      difficulty: "Sơ cấp",
      bpm: doc.bpm,
      beatsPerBar: B,
      piano: PIANO_FOR[doc.style],
      cello: "sustain",
      description: meta.description ?? "",
      measures,
      parts: buildParts(spans, placed, doc.style, B, doc.bpm, totalBars * B),
    },
  };
}
