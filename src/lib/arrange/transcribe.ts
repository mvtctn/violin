/**
 * Ghi âm → giai điệu: nhận cao độ (pitch-track), tách nốt, dò nhịp và lượng tử hóa về lưới phách.
 * Thuần tính toán (không dùng Web Audio), chạy hoàn toàn trên máy người dùng: âm thanh không rời thiết bị.
 * Phạm vi: MỘT giai điệu (hát, ngân, huýt sáo, violin, sáo…), có thể kèm nhạc đệm nhỏ hơn giai điệu; nhịp chia đôi (chưa hỗ trợ liên ba).
 */
import { quantile, trackMelody, type Track } from "./pitch-track";
import type { MelodyNote, Meter } from "./types";

/** `c`: độ chắc chắn 0..1; `e`: độ lớn so với mức chung của bản thu. */
export type RawNote = { t: number; end: number; midi: number; c?: number; e?: number };

export type Transcription = {
  notes: MelodyNote[];
  bpm: number;
  beatsPerBar: Meter;
  /** Nốt thô (giây) trước khi đưa về lưới phách. */
  raw: RawNote[];
  /** 0..1: mức khớp giữa lúc vào nốt và lưới nhịp; thấp = nên chỉnh tay. */
  rhythmConfidence: number;
};

export class TranscribeError extends Error {
  code: "too_short" | "silent" | "no_melody";
  constructor(code: TranscribeError["code"]) {
    super(code);
    this.code = code;
  }
}

/** Độ trũng của giai điệu để coi là kéo lại cùng nốt: thấp hơn thì sót, cao hơn thì rung cũng bị cắt. */
const DIP = 0.74;
/** Số khung (trên 12) mà bè đệm phải còn vang sau khi giai điệu vào. */
const RING = 8;
/** Đoạn đầu nhỏ hơn nốt sau chừng này thì coi là tiếng của bè đệm. */
const STOLEN = 0.85;
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[s.length >> 1] : 0;
};

/** Hạ tần số lấy mẫu về ~22 kHz (lọc thông thấp trước để không chồng phổ). */
export function decimate(x: Float32Array, sr: number): { x: Float32Array; sr: number } {
  const k = Math.max(1, Math.round(sr / 22050));
  if (k === 1) return { x, sr };
  const half = 8 * k;
  const h = new Float32Array(2 * half + 1);
  let sum = 0;
  for (let i = -half; i <= half; i++) {
    const s = i === 0 ? 1 : Math.sin((Math.PI * i) / k) / ((Math.PI * i) / k);
    h[i + half] = s * (0.54 + 0.46 * Math.cos((Math.PI * i) / half));
    sum += h[i + half];
  }
  const n = Math.floor(x.length / k);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let acc = 0;
    const c = i * k;
    for (let j = -half; j <= half; j++) {
      const p = c + j;
      if (p >= 0 && p < x.length) acc += x[p] * h[j + half];
    }
    y[i] = acc / sum;
  }
  return { x: y, sr: sr / k };
}

function smooth(midi: Float32Array): Float32Array {
  const out = new Float32Array(midi.length).fill(NaN);
  for (let i = 0; i < midi.length; i++) {
    if (Number.isNaN(midi[i])) continue;
    const w: number[] = [];
    for (let j = Math.max(0, i - 3); j <= Math.min(midi.length - 1, i + 3); j++) if (!Number.isNaN(midi[j])) w.push(midi[j]);
    // Khung có tiếng lẻ loi giữa khoảng lặng thường là tạp âm
    out[i] = w.length >= 3 ? median(w) : NaN;
  }
  return out;
}

/** Tách nốt theo đổi cao độ ổn định, khoảng lặng và chỗ nhấn lại cùng một nốt. */
function segment(tr: Track): RawNote[] {
  const m = smooth(tr.midi);
  type Seg = { a: number; b: number };
  const segs: Seg[] = [];
  const GAP = 4;
  const HOLD = 5;
  let cur: { a: number; b: number; vals: number[] } | null = null;
  let cand: { a: number; vals: number[] } | null = null;
  let gap = 0;
  const close = () => {
    if (cur) segs.push({ a: cur.a, b: cur.b });
    cur = null;
    cand = null;
  };
  for (let i = 0; i < m.length; i++) {
    const v = m[i];
    if (Number.isNaN(v)) {
      if (++gap >= GAP) close();
      continue;
    }
    gap = 0;
    if (!cur) {
      cur = { a: i, b: i + 1, vals: [v] };
      continue;
    }
    const center = median(cur.vals.slice(-40));
    if (Math.abs(v - center) < 0.7) {
      cur.vals.push(v);
      cur.b = i + 1;
      cand = null;
      continue;
    }
    // Đang lướt (glissando) thì tâm ứng viên còn chạy: chỉ nhận nốt mới khi cao độ đã đứng yên
    if (!cand || Math.abs(v - median(cand.vals)) > 0.5) cand = { a: i, vals: [v] };
    else cand.vals.push(v);
    if (cand.vals.length >= HOLD) {
      const c = cand;
      cur.b = c.a;
      segs.push({ a: cur.a, b: cur.b });
      cur = { a: c.a, b: i + 1, vals: c.vals };
      cand = null;
    }
  }
  close();

  // Nhấn lại cùng cao độ: năng lượng trũng hẳn so với mức vang ở CẢ hai phía.
  // Rung (vibrato) cũng làm âm lượng dao động nhưng nông và đều nên không chạm ngưỡng.
  const env = new Float32Array(tr.rms.length);
  for (let i = 0; i < env.length; i++) {
    let s = 0;
    let n = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(env.length - 1, i + 2); j++, n++) s += tr.env[j];
    env[i] = s / n;
  }
  const split: Seg[] = [];
  for (const s of segs) {
    let a = s.a;
    for (let i = s.a + 10; i < s.b - 10; i++) {
      if (i - a < 10) continue;
      let isMin = true;
      for (let j = i - 5; j <= i + 5 && isMin; j++) if (env[j] < env[i]) isMin = false;
      if (!isMin) continue;
      const before = median(Array.from(env.subarray(Math.max(a, i - 24), i - 3)));
      const after = median(Array.from(env.subarray(i + 4, Math.min(s.b, i + 25))));
      if (env[i] < DIP * Math.min(before, after)) {
        split.push({ a, b: i });
        a = i;
        i += 8;
      }
    }
    split.push({ a, b: s.b });
  }

  const level = median(Array.from(tr.env).filter((v, i) => v > 0 && !Number.isNaN(m[i]))) || 1;
  const notes: RawNote[] = split
    .filter((s) => s.b - s.a >= 6)
    .map((s) => {
      const pad = s.b - s.a > 14 ? 3 : 1;
      const vals: number[] = [];
      for (let i = s.a + pad; i < s.b - pad; i++) if (!Number.isNaN(m[i])) vals.push(m[i]);
      return {
        t: s.a * tr.hop,
        end: s.b * tr.hop,
        midi: vals.length ? median(vals) : m[s.a],
        c: median(Array.from(tr.conf.subarray(s.a, s.b))),
        e: median(Array.from(tr.env.subarray(s.a, s.b))) / level,
      };
    })
    .filter((n) => Number.isFinite(n.midi));

  if (tr.mixed) {
    // Lúc vừa vào nốt, bè đệm có thể nổi hơn giai điệu trong chốc lát: trả đoạn đó về nốt thật ngay sau
    const rings = (n: RawNote, from: number) => {
      const a = Math.round(from / tr.hop) + 2;
      let hit = 0;
      for (let f = a; f < a + 12; f++) if (f < m.length && tr.sounding(f, n.midi)) hit++;
      return hit >= RING;
    };
    for (let i = notes.length - 2; i >= 0; i--) {
      const n = notes[i];
      const next = notes[i + 1];
      if (n.end - n.t < 0.36 && next.t - n.end < 0.04 && next.end - next.t > 0.1 && n.e! < STOLEN * next.e! && rings(n, next.t)) {
        next.t = n.t;
        notes.splice(i, 1);
      }
    }
    // Khe giữa hai nốt lộ ra bè đệm: nốt ngắn và nhỏ thì bỏ
    for (let i = notes.length - 1; i >= 0; i--) if (notes[i].end - notes[i].t < 0.16 && notes[i].e! < 0.7) notes.splice(i, 1);
  }

  // Sửa nhảy quãng 8 ngắn (họa âm) nếu hai nốt kề đều ở quãng kia
  for (let i = 1; i + 1 < notes.length; i++) {
    const n = notes[i];
    if (n.end - n.t > 0.14) continue;
    for (const k of [-12, 12]) {
      if (Math.abs(n.midi + k - notes[i - 1].midi) < 0.6 && Math.abs(n.midi + k - notes[i + 1].midi) < 5) n.midi += k;
    }
  }
  return notes;
}

/** Người hát/đàn thường lệch chuẩn La 440 một lượng cố định: bù trước khi làm tròn nửa cung. */
function snapPitch(raw: RawNote[]): RawNote[] {
  let sx = 0;
  let sy = 0;
  for (const n of raw) {
    const w = n.end - n.t;
    sx += w * Math.cos(2 * Math.PI * n.midi);
    sy += w * Math.sin(2 * Math.PI * n.midi);
  }
  const off = Math.atan2(sy, sx) / (2 * Math.PI);
  const out: RawNote[] = [];
  for (const n of raw) {
    const midi = Math.round(n.midi - off);
    const last = out[out.length - 1];
    // Nốt lướt rất ngắn dính liền nốt trước cùng cao độ → gộp
    if (last && last.midi === midi && n.t - last.end < 0.03 && n.end - n.t < 0.12) last.end = n.end;
    else out.push({ ...n, midi });
  }
  // Nốt đệm < 90 ms dính liền nốt sau: nhập vào nốt sau
  for (let i = out.length - 2; i >= 0; i--) {
    if (out[i].end - out[i].t < 0.09 && out[i + 1].t - out[i].end < 0.03) {
      out[i + 1].t = out[i].t;
      out.splice(i, 1);
    }
  }
  return out;
}

/** Độ khớp lưới của mọi cặp nốt cách nhau < 4 giây; ít nhạy với việc nhịp trôi dần. */
function gridFit(t: number[], period: number) {
  let s = 0;
  let w = 0;
  for (let i = 0; i < t.length; i++) {
    for (let j = i + 1; j < t.length && t[j] - t[i] < 4; j++) {
      const g = 1 / (1 + (t[j] - t[i]));
      s += g * Math.cos((2 * Math.PI * (t[j] - t[i])) / period);
      w += g;
    }
  }
  return w ? s / w : 0;
}

export function estimateTempo(onsets: number[]): { bpm: number; fit: number } {
  if (onsets.length < 3) return { bpm: 80, fit: 0 };
  let best = { bpm: 80, fit: 0, score: -Infinity };
  for (let bpm = 52; bpm <= 176; bpm += 0.25) {
    const beat = 60 / bpm;
    const f8 = gridFit(onsets, beat / 2);
    const f4 = gridFit(onsets, beat);
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 92) / 0.55) ** 2);
    const score = (0.55 * f8 + 0.45 * f4 + 0.35) * (0.45 + 0.55 * prior);
    if (score > best.score) best = { bpm, fit: Math.max(0, f8), score };
  }
  return { bpm: Math.round(best.bpm), fit: best.fit };
}

const q4 = (x: number) => Math.round(x * 4) / 4;

/** Vị trí phách của từng nốt. Có mốc máy đếm nhịp thì bám mốc; không thì bám theo nhịp người chơi. */
function quantizeOnsets(raw: RawNote[], bpm: number, clickOrigin: number | null): { pos: number[]; err: number } {
  const beat = 60 / bpm;
  const pos: number[] = [];
  let errSum = 0;
  let T = beat;
  let anchorT = raw[0].t;
  let anchorPos = 0;
  if (clickOrigin !== null) {
    // Độ trễ micro + phản xạ (tai nghe Bluetooth có thể tới 0,3 giây) dễ vượt nửa móc đơn, nên trong các
    // độ trễ khớp lưới, chọn cái khiến nhiều nốt rơi đúng phách nhất và gần mức thường gặp (~90 ms).
    let sx = 0;
    let sy = 0;
    const p = beat / 2;
    for (const n of raw) {
      const a = (2 * Math.PI * (n.t - clickOrigin)) / p;
      sx += Math.cos(a);
      sy += Math.sin(a);
    }
    const base = (Math.atan2(sy, sx) / (2 * Math.PI)) * p;
    let bestScore = -Infinity;
    for (let k = -2; k <= 4; k++) {
      const lag = base + k * p;
      if (lag < -0.15 || lag > 0.45) continue;
      const onBeat = raw.filter((n) => Math.round((n.t - clickOrigin - lag) / p) % 2 === 0).length / raw.length;
      const score = onBeat - 0.5 * ((lag - 0.09) / 0.2) ** 2;
      if (score > bestScore) {
        bestScore = score;
        anchorT = clickOrigin + lag;
      }
    }
  }
  raw.forEach((n, i) => {
    const g = anchorPos + (n.t - anchorT) / T;
    const e8 = Math.round(g * 2) / 2;
    let q = Math.abs(g - e8) > 0.17 ? q4(g) : e8;
    const prev = pos[i - 1];
    if (prev !== undefined && q <= prev) q = prev + 0.25;
    pos.push(q);
    const err = g - q;
    errSum += Math.min(0.25, Math.abs(err));
    if (clickOrigin === null) {
      const adv = Math.max(0.5, q - anchorPos);
      if (Math.abs(err) < 0.2) T = Math.max(beat * 0.8, Math.min(beat * 1.25, T * (1 + (0.18 * err) / Math.max(1, adv))));
      anchorT = n.t - err * T * 0.45;
      anchorPos = q;
    }
  });
  return { pos, err: errSum / raw.length };
}

const metricWeight = (pos: number, B: number) => {
  const p = ((pos % B) + B) % B;
  if (p === 0) return 1;
  if (B === 4 && p === 2) return 0.55;
  if (Number.isInteger(p)) return 0.3;
  return p % 0.5 === 0 ? 0 : -0.2;
};

/** Chọn loại nhịp và chỗ đặt vạch nhịp sao cho nốt dài rơi vào phách mạnh. */
function findBars(pos: number[], dur: number[], forced: Meter | null): { meter: Meter; phase: number } {
  const evalMeter = (B: number) => {
    let best = { phase: 0, score: -Infinity };
    for (let ph = 0; ph < B; ph += 0.5) {
      let s = 0;
      let w = 0;
      pos.forEach((p, i) => {
        const wt = Math.min(3, dur[i]);
        s += wt * metricWeight(p + ph, B);
        w += wt;
      });
      // Đa số giai điệu vào ngay phách 1 và nốt kết rơi vào phách mạnh; lấy đà đúng nửa ô 4/4 thì hiếm
      const end = (((pos[pos.length - 1] + ph) % B) + B) % B;
      const bias = (ph === 0 ? 0.1 : ph % 1 !== 0 ? -0.1 : B === 4 && ph === 2 ? -0.08 : 0) + (end === 0 ? 0.1 : B === 4 && end === 2 ? 0.06 : 0);
      const score = s / Math.max(0.01, w) + bias;
      if (score > best.score + 1e-9) best = { phase: ph, score };
    }
    return best;
  };
  if (forced) return { meter: forced, phase: evalMeter(forced).phase };
  const four = evalMeter(4);
  const three = evalMeter(3);
  // Nhịp 3 có ít phách yếu hơn nên điểm nền cao hơn: cần vượt rõ mới chọn
  return three.score > four.score + 0.12 ? { meter: 3, phase: three.phase } : { meter: 4, phase: four.phase };
}

export type TranscribeOptions = {
  /** Biết trước nhịp (thu cùng máy đếm nhịp hoặc người dùng nhập). */
  bpm?: number | null;
  beatsPerBar?: Meter | null;
  /** Giây trong bản thu ứng với phách 1 đầu tiên của máy đếm nhịp. */
  clickOrigin?: number | null;
  /** Bản thu có nhạc đệm hay không; bỏ trống thì tự nhận. */
  mixed?: boolean | null;
  onProgress?: (p: number) => void;
};

/** Từ nốt thô (giây) → nốt trên lưới phách. Tách riêng để chỉnh nhịp mà không phải nhận cao độ lại. */
export function rawToMelody(raw: RawNote[], opts: TranscribeOptions = {}): Omit<Transcription, "raw"> {
  const onsets = raw.map((n) => n.t);
  const est = opts.bpm ? { bpm: opts.bpm, fit: Math.max(0, gridFit(onsets, 30 / opts.bpm)) } : estimateTempo(onsets);
  const bpm = Math.max(40, Math.min(200, Math.round(est.bpm)));
  const origin = opts.clickOrigin ?? null;
  const { pos, err } = quantizeOnsets(raw, bpm, origin);
  const beat = 60 / bpm;
  const durs = raw.map((n, i) => {
    const sounding = (n.end - n.t) / beat;
    if (i + 1 >= raw.length) return Math.max(0.5, Math.round(sounding * 2) / 2);
    const ioi = pos[i + 1] - pos[i];
    const silence = (raw[i + 1].t - n.end) / beat;
    // Khe nhỏ là hơi thở/đổi vĩ, không phải dấu lặng
    if (silence < 0.45 || ioi <= 0.5) return ioi;
    return Math.max(0.25, Math.min(ioi, Math.ceil(sounding * 2 - 0.3) / 2));
  });

  let meter: Meter;
  let phase: number;
  if (origin !== null) {
    meter = opts.beatsPerBar ?? 4;
    phase = 0;
  } else {
    ({ meter, phase } = findBars(pos, durs, opts.beatsPerBar ?? null));
  }
  let shift = phase;
  const first = pos[0] + shift;
  // Bỏ các ô nhịp trống ở đầu, giữ nguyên vị trí phách
  shift -= Math.floor(first / meter) * meter;
  const notes = raw.map((n, i) => ({ s: pos[i] + shift, d: durs[i], m: n.midi }));
  return {
    notes,
    bpm,
    beatsPerBar: meter,
    rhythmConfidence: Math.max(0, Math.min(1, (1 - err / 0.16) * 0.6 + est.fit * 0.4)),
  };
}

/** `mixed`: nghe thấy nhạc đệm, nên phần chép có thể cần sửa nhiều hơn. */
export type Heard = { raw: RawNote[]; mixed: boolean };

export async function listen(samples: Float32Array, sampleRate: number, opts: TranscribeOptions = {}): Promise<Heard> {
  if (samples.length < sampleRate * 1.2) throw new TranscribeError("too_short");
  const low = decimate(samples, sampleRate);
  const tr = await trackMelody(low.x, low.sr, { mixed: opts.mixed, onProgress: opts.onProgress });
  if (quantile(tr.rms, 0.95) < 0.003) throw new TranscribeError("silent");
  let raw = segment(tr);
  // Bỏ tiếng máy đếm nhịp lọt vào micro trong ô đếm trước
  if (opts.clickOrigin != null) raw = raw.filter((n) => n.t >= opts.clickOrigin! - 0.25);
  raw = snapPitch(raw);
  if (raw.length < 3) throw new TranscribeError("no_melody");
  return { raw, mixed: tr.mixed };
}

export async function transcribe(samples: Float32Array, sampleRate: number, opts: TranscribeOptions = {}): Promise<Transcription> {
  const { raw } = await listen(samples, sampleRate, opts);
  return { ...rawToMelody(raw, opts), raw };
}
