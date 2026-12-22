/**
 * Dò đường cao độ của giai điệu, từng khung 10 ms.
 * 1. YIN (tính bằng FFT) dò chu kỳ, dùng để biết bản thu có nhạc đệm hay không.
 * 2. Tổng họa âm trên phổ (salience) tìm giọng nổi nhất ở mỗi khung.
 * Đường cao độ được chọn bằng Viterbi nên ít nhảy quãng 8 hơn cách chọn từng khung riêng lẻ.
 */

export type Track = {
  /** Giây mỗi khung. */
  hop: number;
  /** Cao độ MIDI (lẻ), NaN = không có giai điệu. */
  midi: Float32Array;
  /** Độ lớn của giai điệu, dùng để tìm chỗ nhấn lại cùng một nốt. */
  env: Float32Array;
  /** 0..1: độ chắc chắn của từng khung. */
  conf: Float32Array;
  /** Âm lượng chung. */
  rms: Float32Array;
  /** Ở khung f còn nghe thấy cao độ này không, kể cả khi nó không phải giai điệu. */
  sounding: (f: number, pitch: number) => boolean;
  /** Bản thu có nhạc đệm. */
  mixed: boolean;
};

const HOP_SEC = 0.01;
const FMIN = 65;
const FMAX = 2100;

/** FFT phức cơ số 2, tại chỗ. */
export function makeFft(n: number) {
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sin[i] = Math.sin((2 * Math.PI * i) / n);
  }
  const rev = new Uint32Array(n);
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b);
    rev[i] = r;
  }
  return (re: Float64Array, im: Float64Array) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        const a = re[i];
        re[i] = re[j];
        re[j] = a;
        const b = im[i];
        im[i] = im[j];
        im[j] = b;
      }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1;
      const step = n / size;
      for (let s = 0; s < n; s += size) {
        for (let k = 0, w = 0; k < half; k++, w += step) {
          const p = s + k;
          const q = p + half;
          const tr = re[q] * cos[w] + im[q] * sin[w];
          const ti = im[q] * cos[w] - re[q] * sin[w];
          re[q] = re[p] - tr;
          im[q] = im[p] - ti;
          re[p] += tr;
          im[p] += ti;
        }
      }
    }
  };
}

export const quantile = (a: ArrayLike<number>, q: number) => {
  const s = Float32Array.from(a).sort();
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};

/** Các ứng viên của từng khung, xếp liền nhau; `m` = NaN là chỗ trống. */
type Lattice = { k: number; m: Float32Array; cost: Float32Array };

/** Đường rẻ nhất qua các ứng viên. `rest` là giá để coi khung đó không có giai điệu. */
function viterbi(lat: Lattice, frames: number, rest: Float32Array, jump: (d: number) => number, toggle: number): Int8Array {
  const { k, m, cost } = lat;
  const S = k + 1;
  let prev = new Float64Array(S).fill(0);
  let cur = new Float64Array(S);
  const back = new Int8Array(frames * S);
  for (let f = 0; f < frames; f++) {
    for (let s = 0; s < S; s++) {
      const isRest = s === k;
      const pitch = isRest ? NaN : m[f * k + s];
      if (!isRest && Number.isNaN(pitch)) {
        cur[s] = Infinity;
        continue;
      }
      let best = Infinity;
      let from = k;
      for (let q = 0; q < S; q++) {
        if (prev[q] === Infinity) continue;
        let c = prev[q];
        if (f > 0) {
          if (isRest !== (q === k)) c += toggle;
          else if (!isRest) c += jump(Math.abs(pitch - m[(f - 1) * k + q]));
        }
        if (c < best) {
          best = c;
          from = q;
        }
      }
      cur[s] = best + (isRest ? rest[f] : cost[f * k + s]);
      back[f * S + s] = from;
    }
    [prev, cur] = [cur, prev];
  }
  const path = new Int8Array(frames);
  let s = 0;
  for (let q = 1; q < S; q++) if (prev[q] < prev[s]) s = q;
  for (let f = frames - 1; f >= 0; f--) {
    path[f] = s;
    s = back[f * S + s];
  }
  return path;
}

const YIN_K = 5;

/** Ứng viên chu kỳ: các điểm trũng của hàm hiệu YIN, trung bình trên 3 khung để bớt nhiễu. */
function yinLattice(x: Float32Array, sr: number, hop: number, frames: number, active: Uint8Array, tick: (f: number) => void): Lattice {
  const win = Math.round(sr * 0.035);
  const tauMax = Math.ceil(sr / FMIN);
  const tauMin = Math.max(2, Math.floor(sr / FMAX));
  let n = 1;
  while (n < win + tauMax + 1) n <<= 1;
  const fft = makeFft(n);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const pr = new Float64Array(n);
  const pi = new Float64Array(n);
  const W = tauMax + 1;
  const rows = [new Float32Array(W), new Float32Array(W), new Float32Array(W)];
  const have = [-1, -1, -1];
  const row = (f: number) => {
    const slot = f % 3;
    const d = rows[slot];
    if (have[slot] === f) return d;
    have[slot] = f;
    const o = f * hop;
    // Phần thực: cả đoạn; phần ảo: chỉ cửa sổ đầu. Một lần FFT cho cả hai.
    for (let i = 0; i < n; i++) {
      const v = i < win + tauMax ? x[o + i] : 0;
      re[i] = v;
      im[i] = i < win ? v : 0;
    }
    fft(re, im);
    for (let i = 0; i < n; i++) {
      const j = (n - i) & (n - 1);
      const ar = (re[i] + re[j]) / 2;
      const ai = (im[i] - im[j]) / 2;
      const br = (im[i] + im[j]) / 2;
      const bi = (re[j] - re[i]) / 2;
      // A · conj(B), rồi lấy liên hợp để dùng lại FFT thuận làm FFT ngược
      pr[i] = ar * br + ai * bi;
      pi[i] = -(ai * br - ar * bi);
    }
    fft(pr, pi);
    let e0 = 0;
    for (let i = 0; i < win; i++) e0 += x[o + i] * x[o + i];
    let e = e0;
    let run = 0;
    d[0] = 1;
    for (let tau = 1; tau < W; tau++) {
      const a = x[o + tau - 1];
      const b = x[o + tau + win - 1];
      e += b * b - a * a;
      const v = Math.max(0, e0 + e - (2 * pr[tau]) / n);
      run += v;
      d[tau] = run > 0 ? (v * tau) / run : 1;
    }
    return d;
  };

  const m = new Float32Array(frames * YIN_K).fill(NaN);
  const cost = new Float32Array(frames * YIN_K);
  const avg = new Float32Array(W);
  for (let f = 0; f < frames; f++) {
    tick(f);
    if (!active[f]) continue;
    const a = row(Math.max(0, f - 1));
    const b = row(f);
    const c = row(Math.min(frames - 1, f + 1));
    for (let t = 0; t < W; t++) avg[t] = 0.25 * a[t] + 0.5 * b[t] + 0.25 * c[t];
    const found: { tau: number; v: number }[] = [];
    for (let t = tauMin; t < tauMax; t++) {
      if (avg[t] < 0.6 && avg[t] <= avg[t - 1] && avg[t] < avg[t + 1]) found.push({ tau: t, v: avg[t] });
    }
    // Bội của chu kỳ thật cũng trũng gần bằng: nghiêng nhẹ về chu kỳ ngắn
    found.sort((p, q) => p.v + 0.0004 * p.tau - (q.v + 0.0004 * q.tau));
    for (let i = 0; i < Math.min(YIN_K, found.length); i++) {
      const { tau, v } = found[i];
      const l = avg[tau - 1];
      const r = avg[tau + 1];
      const den = l - 2 * v + r;
      const p = tau + (den > 1e-9 ? Math.max(-0.5, Math.min(0.5, (l - r) / (2 * den))) : 0);
      m[f * YIN_K + i] = 69 + 12 * Math.log2(sr / p / 440);
      cost[f * YIN_K + i] = v + 0.0004 * tau;
    }
  }
  return { k: YIN_K, m, cost };
}

/** Phần âm lạ từ mức này trở lên thì coi là có nhạc đệm. */
const MIXED_AT = 0.1;

const SAL_K = 6;
const SAL_HIGH = 98;
const SAL_STEP = 0.2;
const HARMONICS = 8;
// Các hằng số dưới đây được đo trên 42 bản thu dựng từ mẫu violin thật (sạch, vang, ồn, có đệm piano)
const H_DECAY = 0.86;
const NOISE = 7;
const HALF = 0.6;

type Salience = Lattice & { strength: Float32Array };

type Peak = { pitch: number; mag: number };

/** Đỉnh phổ (đã nội suy) quanh giữa khung f. Mảng trả về được dùng lại ở lần gọi sau. */
function spectrum(x: Float32Array, sr: number, hop: number) {
  const size = 2048;
  const n = 4096;
  const fft = makeFft(n);
  const hann = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const mag = new Float64Array(n / 2);
  const mid = Math.round(sr * 0.0175);
  const top = Math.min(n / 2 - 2, Math.floor((6000 * n) / sr));
  const out: Peak[] = [];
  return (f: number, floor: number): Peak[] => {
    out.length = 0;
    const o = f * hop + mid - size / 2;
    for (let i = 0; i < n; i++) {
      const p = o + i;
      re[i] = i < size && p >= 0 && p < x.length ? x[p] * hann[i] : 0;
      im[i] = 0;
    }
    fft(re, im);
    let max = 0;
    for (let i = 0; i <= top + 1; i++) {
      mag[i] = Math.hypot(re[i], im[i]);
      if (mag[i] > max) max = mag[i];
    }
    if (max < 1e-3) return out;
    // Đỉnh phải vượt hẳn nền nhiễu của chính khung đó
    const cut = Math.max(max * floor, NOISE * quantile(mag.subarray(8, top), 0.5));
    for (let i = 8; i <= top; i++) {
      if (mag[i] < cut || mag[i] <= mag[i - 1] || mag[i] < mag[i + 1]) continue;
      const l = Math.log(mag[i - 1] + 1e-9);
      const c = Math.log(mag[i] + 1e-9);
      const r = Math.log(mag[i + 1] + 1e-9);
      const den = l - 2 * c + r;
      const hz = ((i + (den < 0 ? (0.5 * (l - r)) / den : 0)) * sr) / n;
      out.push({ pitch: 69 + 12 * Math.log2(hz / 440), mag: mag[i] });
    }
    return out;
  };
}

/**
 * Phần âm có cao độ nằm NGOÀI họa âm của giọng chính. Tiếng ồn phòng không tạo đỉnh phổ rõ,
 * còn nhạc đệm thì có, nên dùng để phân biệt hai trường hợp.
 */
function foreignTones(peaksAt: (f: number, floor: number) => Peak[], midi: Float32Array, active: Uint8Array): number {
  const vals: number[] = [];
  for (let f = 0; f < midi.length; f += 7) {
    if (!active[f]) continue;
    if (Number.isNaN(midi[f])) {
      vals.push(1);
      continue;
    }
    let all = 0;
    let off = 0;
    for (const p of peaksAt(f, 0.05)) {
      const h = 2 ** ((p.pitch - midi[f]) / 12);
      all += p.mag;
      if (Math.abs(h - Math.round(h)) > 0.04 * Math.max(1, h * 0.5) || h < 0.9) off += p.mag;
    }
    vals.push(all ? off / all : 0);
  }
  return quantile(vals, 0.5);
}

/** Tổng họa âm từ các đỉnh phổ. Bè đệm trầm được giảm nhẹ vì giai điệu thường nằm trên. */
function salienceLattice(peaksAt: (f: number, floor: number) => Peak[], frames: number, low: number, tilt: number, tick: (f: number) => void): Salience {
  const bins = Math.round((SAL_HIGH - low) / SAL_STEP) + 1;
  const sal = new Float64Array(bins);
  const m = new Float32Array(frames * SAL_K).fill(NaN);
  const cost = new Float32Array(frames * SAL_K);
  const strength = new Float32Array(frames * SAL_K);
  const spread = (pitch: number, a: number) => {
    const at = (pitch - low) / SAL_STEP;
    for (let b = Math.max(0, Math.ceil(at - 2)); b <= Math.min(bins - 1, at + 2); b++) {
      const g = Math.cos(((b - at) * Math.PI) / 5);
      sal[b] += a * g * g;
    }
  };
  for (let f = 0; f < frames; f++) {
    tick(f);
    sal.fill(0);
    for (const { pitch, mag } of peaksAt(f, 0.006)) {
      const a = Math.sqrt(mag);
      for (let h = 1, w = 1; h <= HARMONICS; h++, w *= H_DECAY) {
        spread(pitch - 12 * Math.log2(h), a * w);
        // Có âm nằm giữa hai họa âm nghĩa là nốt thật ở quãng tám dưới
        if (h > 1) spread(pitch - 12 * Math.log2(h - 0.5), -HALF * a * w);
      }
    }
    for (let b = 0; b < bins; b++) {
      const p = low + b * SAL_STEP;
      if (p < 64) sal[b] *= 1 - tilt * (64 - p);
    }
    const peaks: { b: number; v: number }[] = [];
    for (let b = 1; b < bins - 1; b++) if (sal[b] > 0 && sal[b] > sal[b - 1] && sal[b] >= sal[b + 1]) peaks.push({ b, v: sal[b] });
    peaks.sort((p, q) => q.v - p.v);
    const best = peaks[0]?.v ?? 1;
    for (let i = 0; i < Math.min(SAL_K, peaks.length); i++) {
      const { b, v } = peaks[i];
      const den = sal[b - 1] - 2 * v + sal[b + 1];
      m[f * SAL_K + i] = low + SAL_STEP * (b + (den < 0 ? (0.5 * (sal[b - 1] - sal[b + 1])) / den : 0));
      cost[f * SAL_K + i] = 1 - v / best;
      strength[f * SAL_K + i] = v;
    }
  }
  return { k: SAL_K, m, cost, strength };
}

export async function trackMelody(x: Float32Array, sr: number, opts: { mixed?: boolean | null; onProgress?: (p: number) => void } = {}): Promise<Track> {
  const win = Math.round(sr * 0.035);
  const tauMax = Math.ceil(sr / FMIN);
  const hop = Math.max(1, Math.round(sr * HOP_SEC));
  const frames = Math.max(0, Math.floor((x.length - win - tauMax) / hop));
  const rms = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let e = 0;
    for (let j = f * hop, end = j + win; j < end; j++) e += x[j] * x[j];
    rms[f] = Math.sqrt(e / win);
  }
  const peak = quantile(rms, 0.95);
  const gate = Math.max(0.0015, peak * 0.05, Math.min(quantile(rms, 0.08) * 2.5, peak * 0.15));
  const active = Uint8Array.from(rms, (v) => (v >= gate ? 1 : 0));

  const yin = yinLattice(x, sr, hop, frames, active, (f) => {
    if (f % 200 === 0) opts.onProgress?.((0.5 * f) / frames);
  });
  const rest = Float32Array.from(active, (a) => (a ? 0.42 : 0));
  const path = viterbi(yin, frames, rest, (d) => (d < 0.6 ? 0.02 * d : 0.12 + 0.012 * Math.min(24, d)), 0.12);
  const midi = new Float32Array(frames).fill(NaN);
  const conf = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    if (path[f] === YIN_K) continue;
    const i = f * YIN_K + path[f];
    midi[f] = yin.m[i];
    conf[f] = Math.max(0, Math.min(1, 1 - yin.cost[i] / 0.4));
  }
  const peaksAt = spectrum(x, sr, hop);
  const foreign = foreignTones(peaksAt, midi, active);
  const mixed = opts.mixed ?? foreign > MIXED_AT;

  const sal = salienceLattice(peaksAt, frames, mixed ? 50 : 38, mixed ? 0.012 : 0.002, (f) => {
    if (f % 200 === 0) opts.onProgress?.(0.5 + (0.5 * f) / frames);
  });
  const lead = new Float32Array(frames);
  for (let f = 0; f < frames; f++) lead[f] = sal.strength[f * SAL_K];
  const ref = quantile(lead, 0.8) || 1;
  const quiet = Float32Array.from(lead, (v, f) => (v < ref * 0.25 || !active[f] ? 0 : 0.6));
  const line = viterbi(sal, frames, quiet, (d) => (d < 0.6 ? 0.05 * d : 0.9 + 0.05 * Math.min(24, d)), 0.6);
  const env = new Float32Array(frames);
  midi.fill(NaN);
  conf.fill(0);
  for (let f = 0; f < frames; f++) {
    if (line[f] === SAL_K) continue;
    const i = f * SAL_K + line[f];
    midi[f] = sal.m[i];
    env[f] = sal.strength[i];
    conf[f] = Math.max(0, 1 - sal.cost[i] * 2) * Math.min(1, sal.strength[i] / (ref * 0.6));
  }
  const sounding = (f: number, pitch: number) => {
    for (let i = f * SAL_K; i < (f + 1) * SAL_K; i++) if (Math.abs(sal.m[i] - pitch) < 0.5) return true;
    return false;
  };
  opts.onProgress?.(1);
  return { hop: hop / sr, midi, env, conf, rms, mixed, sounding };
}
