/**
 * Phần tính toán của phân tích bản ghi, không đụng tới trình duyệt nên chạy được trong Web Worker và kiểm thử được:
 * tách nốt, đo cao độ (YIN), so toàn bài theo nhịp người chơi thật sự kéo, vibrato và độ ổn định âm sắc.
 */
export type PitchFrame = { t: number; freq: number; midi: number; rms: number; clarity: number };

export type NoteAnalysis = {
  index: number;
  targetNote: string;
  targetMidi: number;
  startTime: number;
  endTime: number;
  expectedStart: number;
  expectedDur: number;
  detectedMidi: number | null;
  centsOff: number;
  timingMs: number;
  durationRatio: number;
  status: "good" | "warn" | "bad";
};

export type AnalysisReport = {
  durationSec: number;
  pitchScore: number;
  rhythmScore: number;
  toneScore: number;
  vibratoRateHz: number;
  vibratoWidthCents: number;
  pitchStability: number;
  scratchRatio: number;
  volumeEvenness: number;
  frames: PitchFrame[];
  notes: NoteAnalysis[];
  detectedCount: number;
  /** Số nốt của cả bài; `notes` chỉ gồm phần đã chơi tới. */
  targetCount: number;
  /** Nhịp thật của người chơi, null khi không đủ nốt để đo. */
  tempoBpm: number | null;
};

/** Nốt mục tiêu: `start` và `dur` tính bằng giây theo nhịp gốc của bài. */
export type Target = { note: string; midi: number; start: number; dur: number };
type Detected = { midi: number; start: number; end: number };

function yinPitch(buf: Float32Array, sr: number, d: Float32Array): { freq: number; clarity: number; rms: number } | null {
  const half = Math.floor(buf.length / 2);
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.008) return null;

  const minTau = Math.max(8, Math.floor(sr / 1800));
  const maxTau = Math.min(half - 1, Math.floor(sr / 140));
  d[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let j = 0; j < half; j++) {
      const diff = buf[j] - buf[j + tau];
      sum += diff * diff;
    }
    running += sum;
    d[tau] = running > 0 ? (sum * tau) / running : 1;
  }

  let tauEst = -1;
  for (let tau = minTau; tau < maxTau; tau++) {
    if (d[tau] < 0.28) {
      while (tau + 1 < maxTau && d[tau + 1] < d[tau]) tau++;
      tauEst = tau;
      break;
    }
  }
  if (tauEst === -1) {
    let best = 1;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (d[tau] < best) {
        best = d[tau];
        tauEst = tau;
      }
    }
    if (best > 0.42 || tauEst <= 0) return null;
  }

  let better = tauEst;
  if (tauEst > minTau && tauEst < maxTau - 1) {
    const s0 = d[tauEst - 1];
    const s1 = d[tauEst];
    const s2 = d[tauEst + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (denom !== 0) better = tauEst + (s2 - s0) / denom;
  }

  const clarity = Math.max(0, Math.min(1, 1 - d[tauEst]));
  if (clarity < 0.58) return null;
  return { freq: sr / better, clarity, rms };
}

function highFreqRatio(buf: Float32Array): number {
  let zc = 0;
  let energy = 0;
  for (let i = 1; i < buf.length; i++) {
    energy += buf[i] * buf[i];
    if ((buf[i] >= 0) !== (buf[i - 1] >= 0)) zc++;
  }
  if (energy < 1e-5) return 0;
  return Math.min(1, zc / (buf.length * 0.35));
}

const SKIP_DETECTED = 1.5;
const SKIP_TARGET = 2;

/**
 * Căn chỉnh nốt nghe được với nốt của bài. Nốt bị bỏ trả -1; phần cuối bài chưa chơi tới không bị phạt.
 * Nốt lặp cùng cao độ kéo liền thường nghe như một nốt dài, nên được phép ghép chung (`held`).
 */
export function alignNotes(detected: Detected[], targets: { midi: number }[]): { map: number[]; held: boolean[]; reached: number } {
  const n = detected.length;
  const m = targets.length;
  const map = targets.map(() => -1);
  const held = targets.map(() => false);
  if (!n || !m) return { map, held, reached: 0 };
  const w = m + 1;
  const dp = new Float64Array((n + 1) * w).fill(Infinity);
  const op = new Uint8Array((n + 1) * w); // 1 khớp, 2 bỏ nốt nghe được, 3 bỏ nốt của bài, 4 ghép với nốt trước
  dp[0] = 0;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const k = i * w + j;
      const step = (v: number, o: number) => {
        if (v < dp[k]) {
          dp[k] = v;
          op[k] = o;
        }
      };
      if (i && j) step(dp[k - w - 1] + pitchCost(detected[i - 1].midi - targets[j - 1].midi), 1);
      if (i) step(dp[k - w] + SKIP_DETECTED, 2);
      if (j) step(dp[k - 1] + SKIP_TARGET, 3);
      if (i && j > 1 && (op[k - 1] === 1 || op[k - 1] === 4) && targets[j - 1].midi === targets[j - 2].midi) step(dp[k - 1] + 0.4, 4);
    }
  }
  // Bản thu có thể dừng giữa bài: chọn điểm kết tốt nhất thay vì ép tới nốt cuối
  let j = 0;
  for (let c = 1; c <= m; c++) if (dp[n * w + c] <= dp[n * w + j]) j = c;
  const reached = j;
  let i = n;
  while (i > 0 || j > 0) {
    const o = op[i * w + j];
    if (o === 1) map[--j] = --i;
    else if (o === 2) i--;
    else if (o === 4) {
      map[--j] = i - 1;
      held[j] = true;
    } else j--;
  }
  return { map, held, reached };
}

/** Lệch tới 1 bán cung vẫn coi là cùng nốt; đúng tên nốt nhưng lệch quãng tám nhẹ hơn là chơi nhầm nốt. */
function pitchCost(diff: number): number {
  const a = Math.abs(diff);
  const oct = Math.abs(a - 12);
  return a <= 1 ? a : oct < 0.6 ? 1.2 + oct : Math.min(8, a + 1);
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const k = s.length >> 1;
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};

/** Khớp đường thẳng "giờ thật = a + b × giờ trong bài", bền với vài nốt sai (Theil–Sen). */
export function fitTempo(pairs: { x: number; y: number }[]): { a: number; b: number } {
  const slopes: number[] = [];
  const gap = Math.max(1, Math.floor(pairs.length / 3));
  for (let i = 0; i + gap < pairs.length; i++) {
    const dx = pairs[i + gap].x - pairs[i].x;
    if (dx > 0) slopes.push((pairs[i + gap].y - pairs[i].y) / dx);
  }
  const raw = pairs.length >= 5 && slopes.length ? median(slopes) : 1;
  const b = raw > 0.33 && raw < 3 ? raw : 1;
  return { a: pairs.length ? median(pairs.map((p) => p.y - b * p.x)) : 0, b };
}

export function analyzeSamples(ch: Float32Array, sr: number, targets: Target[], bpm: number): AnalysisReport {
  const win = 2048;
  const hop = Math.max(512, Math.floor(sr * 0.03)); // ~30ms/frame
  const scratch = new Float32Array(win);

  const frames: PitchFrame[] = [];
  let scratchSum = 0;
  for (let pos = 0; pos + win < ch.length; pos += hop) {
    const slice = ch.subarray(pos, pos + win);
    const res = yinPitch(slice, sr, scratch);
    if (!res) continue;
    frames.push({ t: pos / sr, freq: res.freq, midi: 69 + 12 * Math.log2(res.freq / 440), rms: res.rms, clarity: res.clarity });
    scratchSum += highFreqRatio(slice);
  }

  // Tách nốt bằng khoảng lặng hoặc đổi cao độ > 0.75 bán cung
  const segments: (Detected & { sum: number; frames: PitchFrame[] })[] = [];
  for (const f of frames) {
    const last = segments[segments.length - 1];
    if (!last || f.t - last.end > 0.14 || Math.abs(f.midi - last.midi) > 0.75) {
      segments.push({ midi: f.midi, start: f.t, end: f.t + hop / sr, sum: f.midi, frames: [f] });
    } else {
      last.end = f.t + hop / sr;
      last.frames.push(f);
      last.sum += f.midi;
      last.midi = last.sum / last.frames.length;
    }
  }
  const detected = segments.filter((s) => s.end - s.start >= 0.08);

  // Vibrato từ các đoạn ngân dài >= 0.5s
  let vibRateSum = 0;
  let vibWidthSum = 0;
  let vibCount = 0;
  for (const seg of detected) {
    const dur = seg.end - seg.start;
    if (dur < 0.5 || seg.frames.length < 10) continue;
    let lo = Infinity;
    let hi = -Infinity;
    let crossings = 0;
    let prev = 0;
    seg.frames.forEach((f, i) => {
      const c = (f.midi - seg.midi) * 100;
      lo = Math.min(lo, c);
      hi = Math.max(hi, c);
      if (i && c >= 0 !== prev >= 0) crossings++;
      prev = c;
    });
    const width = hi - lo;
    const rate = crossings / 2 / dur;
    if (width >= 15 && width <= 120 && rate >= 3 && rate <= 9) {
      vibRateSum += rate;
      vibWidthSum += width / 2;
      vibCount++;
    }
  }

  const { map, held, reached } = alignNotes(detected, targets);
  const pairs = targets.flatMap((tg, i) => (map[i] >= 0 && !held[i] ? [{ x: tg.start, y: detected[map[i]].start }] : []));
  const { a, b } = fitTempo(pairs);

  const notes: NoteAnalysis[] = targets.slice(0, reached).map((tg, i) => {
    const d = map[i] >= 0 ? detected[map[i]] : null;
    const at = a + b * tg.start;
    const dur = b * tg.dur;
    const centsOff = d ? Math.round((d.midi - tg.midi) * 100) : 0;
    const absC = Math.abs(centsOff);
    return {
      index: i,
      targetNote: tg.note,
      targetMidi: tg.midi,
      startTime: d && !held[i] ? d.start : at,
      endTime: d && !held[i] ? d.end : at + dur,
      expectedStart: at,
      expectedDur: dur,
      detectedMidi: d ? Number(d.midi.toFixed(2)) : null,
      centsOff,
      timingMs: d && !held[i] ? Math.round((d.start - at) * 1000) : 0,
      durationRatio: d && !held[i] ? Number(Math.min(10, (d.end - d.start) / Math.max(0.1, dur)).toFixed(2)) : d ? 1 : 0,
      status: !d ? "bad" : absC <= 22 ? "good" : absC <= 45 ? "warn" : "bad",
    };
  });

  const mean = (v: number[]) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0);
  const pct = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const avgRms = mean(frames.map((f) => f.rms));
  const rmsSd = Math.sqrt(mean(frames.map((f) => (f.rms - avgRms) ** 2)));
  const volumeEvenness = avgRms > 0 ? pct((1 - rmsSd / avgRms) * 100) : 0;
  const scratchRatio = frames.length ? Number((scratchSum / frames.length).toFixed(2)) : 0;
  const pitchStability = detected.length
    ? pct(100 - mean(detected.map((s) => Math.min(60, Math.sqrt(mean(s.frames.map((f) => ((f.midi - s.midi) * 100) ** 2)))))))
    : 0;
  const every = Math.max(1, Math.ceil(frames.length / 800));

  return {
    durationSec: Number((ch.length / sr).toFixed(2)),
    pitchScore: notes.length ? pct(mean(notes.map((x) => (x.detectedMidi === null ? 0 : Math.max(0, 100 - Math.abs(x.centsOff) * 1.6))))) : targets.length ? 0 : pitchStability,
    rhythmScore: notes.length ? pct(mean(notes.map((x) => (x.detectedMidi === null ? 0 : Math.max(0, 100 - Math.abs(x.timingMs) * 0.15))))) : targets.length ? 0 : volumeEvenness,
    toneScore: pct(pitchStability * 0.45 + volumeEvenness * 0.35 + (1 - scratchRatio) * 20),
    vibratoRateHz: vibCount ? Number((vibRateSum / vibCount).toFixed(1)) : 0,
    vibratoWidthCents: vibCount ? Math.round(vibWidthSum / vibCount) : 0,
    pitchStability,
    scratchRatio,
    volumeEvenness,
    frames: frames.filter((_, i) => i % every === 0),
    notes,
    detectedCount: detected.length,
    targetCount: targets.length,
    tempoBpm: pairs.length >= 5 ? Math.round(bpm / b) : null,
  };
}
