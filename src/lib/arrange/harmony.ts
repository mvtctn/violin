/** Dò tông và đặt hợp âm cho giai điệu (quy hoạch động trên từng ô/nửa ô nhịp). */
import type { MelodyNote, Meter, MusicKey } from "./types";

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
export const mod12 = (x: number) => ((x % 12) + 12) % 12;

function corr(a: number[], b: number[]) {
  const ma = a.reduce((x, y) => x + y, 0) / 12;
  const mb = b.reduce((x, y) => x + y, 0) / 12;
  let n = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < 12; i++) {
    n += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? n / Math.sqrt(da * db) : 0;
}

export function detectKey(notes: MelodyNote[]): MusicKey {
  const hist = Array(12).fill(0) as number[];
  for (const n of notes) hist[mod12(n.m)] += Math.min(4, n.d);
  const last = notes.length ? mod12(notes[notes.length - 1].m) : 0;
  let best: { key: MusicKey; score: number } = { key: { tonic: 0, mode: "major" }, score: -Infinity };
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const mode of ["major", "minor"] as const) {
      const prof = mode === "major" ? MAJOR_PROFILE : MINOR_PROFILE;
      const rot = hist.map((_, pc) => prof[mod12(pc - tonic)]);
      // Giai điệu thường kết ở chủ âm
      const end = last === tonic ? 0.16 : last === mod12(tonic + (mode === "major" ? 4 : 3)) ? 0.03 : 0;
      const score = corr(hist, rot) + end;
      if (score > best.score) best = { key: { tonic, mode }, score };
    }
  }
  return best.key;
}

/** Số dấu hóa (dương = thăng, âm = giáng). */
export function keyFifths(key: MusicKey): number {
  const major = key.mode === "major" ? key.tonic : mod12(key.tonic + 3);
  const f = mod12(major * 7);
  return f > 6 ? f - 12 : f;
}

/** Tên lớp cao độ đúng chính tả theo tông (Fa trưởng dùng Si giáng, Rê thứ có Đô thăng dẫn âm). */
export function spellPc(pc: number, key: MusicKey): string {
  pc = mod12(pc);
  if (keyFifths(key) >= 0) return SHARP[pc];
  const leading = key.mode === "minor" && pc === mod12(key.tonic + 11);
  return leading ? SHARP[pc] : FLAT[pc];
}
export const spellMidi = (m: number, key: MusicKey) => spellPc(m, key) + (Math.floor(m / 12) - 1);
export const keyLabel = (k: MusicKey) => spellPc(k.tonic, k) + (k.mode === "minor" ? "m" : "");

type Quality = "" | "m" | "7" | "dim";
type Cand = { deg: string; root: number; q: Quality; bias: number };
const IV: Record<Quality, number[]> = { "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 7, 10], dim: [0, 3, 6] };

const MAJOR: Cand[] = [
  { deg: "I", root: 0, q: "", bias: 0.35 },
  { deg: "ii", root: 2, q: "m", bias: 0 },
  { deg: "iii", root: 4, q: "m", bias: -0.45 },
  { deg: "IV", root: 5, q: "", bias: 0.18 },
  { deg: "V", root: 7, q: "", bias: 0.2 },
  { deg: "V7", root: 7, q: "7", bias: 0.05 },
  { deg: "vi", root: 9, q: "m", bias: 0.05 },
];
const MINOR: Cand[] = [
  { deg: "i", root: 0, q: "m", bias: 0.35 },
  { deg: "ii", root: 2, q: "dim", bias: -0.6 },
  { deg: "III", root: 3, q: "", bias: 0 },
  { deg: "iv", root: 5, q: "m", bias: 0.15 },
  { deg: "V", root: 7, q: "", bias: 0.15 },
  { deg: "V7", root: 7, q: "7", bias: 0.05 },
  { deg: "VI", root: 8, q: "", bias: 0.05 },
  { deg: "VII", root: 10, q: "", bias: 0 },
];
const MOVE: Record<string, number> = {
  "V>I": 0.6, "V7>I": 0.8, "V>i": 0.6, "V7>i": 0.8, "IV>V": 0.35, "IV>V7": 0.35, "iv>V": 0.35, "iv>V7": 0.35, "ii>V": 0.45, "ii>V7": 0.5,
  "IV>I": 0.2, "iv>i": 0.2, "vi>IV": 0.25, "vi>ii": 0.25, "I>vi": 0.1, "I>IV": 0.15, "VI>III": 0.15, "VI>VII": 0.2, "VII>III": 0.3, "VII>i": 0.2, "i>VI": 0.15,
  "V>IV": -0.6, "V7>IV": -0.8, "V>ii": -0.6, "V7>ii": -0.8, "V7>vi": -0.1, "V7>V": -0.7, "V7>iv": -0.8, "V>iv": -0.5,
};

const symbol = (c: Cand, key: MusicKey) => spellPc(key.tonic + c.root, key) + c.q;

/** Các hợp âm hợp tông để người dùng chọn tay. */
export const paletteFor = (key: MusicKey) => (key.mode === "major" ? MAJOR : MINOR).map((c) => symbol(c, key));

/** Mỗi ô nhịp 1 hợp âm, nhịp 4/4 có thể 2. Trả "D" hoặc "D A7". */
export function harmonize(notes: MelodyNote[], bars: number, B: Meter, key: MusicKey): string[] {
  const cands = key.mode === "major" ? MAJOR : MINOR;
  const perBar = B === 4 ? 2 : 1;
  const span = B / perBar;
  const N = bars * perBar;
  const lastSounding = notes.length ? Math.min(N - 1, Math.floor(notes[notes.length - 1].s / span)) : N - 1;

  const emit = (k: number, c: Cand) => {
    const a = k * span;
    const tones = IV[c.q].map((x) => mod12(key.tonic + c.root + x));
    let s = c.bias;
    for (const n of notes) {
      const ov = Math.min(a + span, n.s + n.d) - Math.max(a, n.s);
      if (ov <= 0) continue;
      const strong = n.s <= a && n.s + n.d > a ? 1.6 : Number.isInteger(n.s) ? 1.1 : 0.7;
      const i = tones.indexOf(mod12(n.m));
      s += ov * strong * (i === 0 ? 1.05 : i === 1 ? 1 : i === 2 ? 0.85 : i === 3 ? 0.35 : -0.9);
    }
    return s;
  };

  const score: number[][] = [];
  const back: number[][] = [];
  for (let k = 0; k < N; k++) {
    score.push([]);
    back.push([]);
    cands.forEach((c, j) => {
      let e = emit(k, c);
      if (k === 0 && c.root === 0) e += 0.7;
      if (k >= lastSounding && c.root === 0) e += 3;
      if (k === 0) {
        score[k][j] = e;
        back[k][j] = -1;
        return;
      }
      let best = -Infinity;
      let from = 0;
      cands.forEach((p, i) => {
        let tr = i === j ? 0 : (MOVE[`${p.deg}>${c.deg}`] ?? 0);
        // Đổi giữa ô nhịp phải có lý do rõ; đứng yên qua vạch nhịp thì hơi đơn điệu
        if (perBar === 2 && k % 2 === 1 && i !== j) tr -= 1.1;
        if ((perBar === 1 || k % 2 === 0) && i === j) tr -= 0.25;
        const v = score[k - 1][i] + tr;
        if (v > best) {
          best = v;
          from = i;
        }
      });
      score[k][j] = best + e;
      back[k][j] = from;
    });
  }
  const path = Array(N).fill(0) as number[];
  if (N) path[N - 1] = score[N - 1].indexOf(Math.max(...score[N - 1]));
  for (let k = N - 1; k > 0; k--) path[k - 1] = back[k][path[k]];

  const out: string[] = [];
  for (let b = 0; b < bars; b++) {
    const x = symbol(cands[path[b * perBar]], key);
    const y = perBar === 2 ? symbol(cands[path[b * 2 + 1]], key) : x;
    out.push(x === y ? x : `${x} ${y}`);
  }
  return out;
}
