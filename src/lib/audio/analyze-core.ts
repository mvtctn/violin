/**
 * Phần tính toán của phân tích bản ghi, không đụng tới trình duyệt nên chạy được trong Web Worker và kiểm thử được.
 * Dò cao độ bằng bộ dò của phòng phối khí (chịu được vang, ồn, nhạc đệm nhỏ), rồi ghép từng khung vào nốt của bài
 * theo nhịp người chơi thật sự kéo.
 */
import { trackMelody } from "@/lib/arrange/pitch-track";
import { median } from "./grade";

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
  /** Nốt lặp kéo liền một hơi: không đo được lúc vào nốt. */
  held: boolean;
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

/** Độ rè 0..1 theo số lần đổi dấu mỗi giây. */
function highFreqRatio(buf: Float32Array, sr: number): number {
  let zc = 0;
  let energy = 0;
  for (let i = 1; i < buf.length; i++) {
    energy += buf[i] * buf[i];
    if ((buf[i] >= 0) !== (buf[i - 1] >= 0)) zc++;
  }
  if (energy < 1e-5) return 0;
  return Math.min(1, ((zc / buf.length) * sr) / 16800);
}

/** Giá ghép một khung vào một nốt: gần đúng thì theo độ lệch, sai hẳn thì tăng chậm; lệch quãng tám nhẹ hơn nhầm nốt. */
function frameCost(diff: number): number {
  const a = Math.abs(diff);
  const c = a <= 1 ? a : Math.min(3, 1 + 0.15 * (a - 1));
  const o = Math.abs(a - 12);
  return o < 0.8 ? Math.min(c, 0.7 + o) : c;
}

/**
 * Đi theo bản nhạc: mỗi khung thuộc đúng một nốt của bài và chỉ được tiến, nên hai nốt cách nửa cung không bị gộp.
 * Trả về khoảng khung [đầu, cuối) của từng nốt. Bản thu dừng giữa bài thì chỉ có các nốt đã tới.
 */
export function followScore(midi: ArrayLike<number>, targets: { midi: number }[]): { from: number; to: number }[] {
  const n = midi.length;
  const m = Math.min(targets.length, n);
  if (!m) return [];
  let prev = new Float64Array(m).fill(Infinity);
  let cur = new Float64Array(m);
  const step = new Uint8Array(n * m); // 1 = vừa từ nốt trước sang
  for (let f = 0; f < n; f++) {
    const p = midi[f];
    for (let j = 0; j < m; j++) {
      const stay = f ? prev[j] : j ? Infinity : 0;
      const move = f && j ? prev[j - 1] : Infinity;
      if (move < stay) step[f * m + j] = 1;
      cur[j] = Math.min(stay, move) + (Number.isNaN(p) ? 0.02 : frameCost(p - targets[j].midi));
    }
    [prev, cur] = [cur, prev];
  }
  let j = 0;
  for (let k = 1; k < m; k++) if (prev[k] < prev[j] - 1e-9) j = k;
  const out = Array.from({ length: j + 1 }, () => ({ from: 0, to: 0 }));
  out[j].to = n;
  for (let f = n - 1; f >= 0; f--) {
    if (step[f * m + j]) {
      out[j].from = f;
      j--;
      out[j].to = f;
    }
  }
  return out;
}

type Heard = Detected & { held: boolean };

/** Nốt nghe được trong khoảng khung của từng nốt bài. Nốt lặp kéo liền chia theo trường độ, không chấm giờ vào. */
function hearTargets(midi: Float32Array, hop: number, targets: Target[]): (Heard | null)[] {
  const spans = followScore(midi, targets);
  const out: (Heard | null)[] = [];
  for (let i = 0; i < spans.length; ) {
    let k = i + 1;
    while (k < spans.length && targets[k].midi === targets[i].midi) k++;
    const from = spans[i].from;
    const to = spans[k - 1].to;
    const voiced: number[] = [];
    for (let f = from; f < to; f++) if (!Number.isNaN(midi[f])) voiced.push(f);
    const same = voiced.filter((f) => Math.abs(midi[f] - targets[i].midi) < 0.8);
    const use = same.length >= Math.max(4, voiced.length * 0.35) ? same : voiced;
    if (k - i === 1) out.push(use.length >= 4 ? { midi: median(use.map((f) => midi[f])), start: use[0] * hop, end: (use[use.length - 1] + 1) * hop, held: false } : null);
    else {
      // Các lần nhấn tách nhau bằng khoảng lặng thì tính từng lần, không thì là một hơi vĩ dài
      const runs: number[][] = [];
      for (const f of use) {
        const last = runs[runs.length - 1];
        if (last && f - last[last.length - 1] <= 3) last.push(f);
        else runs.push([f]);
      }
      const real = runs.filter((r) => r.length >= 4);
      const total = targets.slice(i, k).reduce((s, t) => s + t.dur, 0);
      let at = 0;
      for (let q = i; q < k; q++) {
        const run = real.length === k - i ? real[q - i] : null;
        if (run) out.push({ midi: median(run.map((f) => midi[f])), start: run[0] * hop, end: (run[run.length - 1] + 1) * hop, held: false });
        else if (use.length >= 4) {
          const a = use[0] * hop;
          const len = (use[use.length - 1] + 1) * hop - a;
          out.push({ midi: median(use.map((f) => midi[f])), start: a + (len * at) / total, end: a + (len * (at + targets[q].dur)) / total, held: q > i });
        } else out.push(null);
        at += targets[q].dur;
      }
    }
    i = k;
  }
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}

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

export async function analyzeSamples(ch: Float32Array, sr: number, targets: Target[], bpm: number, a4 = 440): Promise<AnalysisReport> {
  const track = await trackMelody(ch, sr);
  // Từ đây cao độ tính theo chuẩn La của người học
  const shift = 12 * Math.log2(440 / a4);
  if (shift) for (let f = 0; f < track.midi.length; f++) track.midi[f] += shift;
  const { hop } = track;
  const win = Math.round(sr * 0.045);
  const frames: PitchFrame[] = [];
  let scratchSum = 0;
  track.midi.forEach((midi, f) => {
    if (Number.isNaN(midi)) return;
    const at = Math.round(f * hop * sr);
    frames.push({ t: f * hop, freq: a4 * 2 ** ((midi - 69) / 12), midi, rms: track.rms[f], clarity: track.conf[f] });
    scratchSum += highFreqRatio(ch.subarray(at, at + win), sr);
  });

  // Tách nốt bằng khoảng lặng hoặc đổi cao độ > 0.75 bán cung
  const segments: (Detected & { sum: number; frames: PitchFrame[] })[] = [];
  for (const f of frames) {
    const last = segments[segments.length - 1];
    if (!last || f.t - last.end > 0.14 || Math.abs(f.midi - last.midi) > 0.75) {
      segments.push({ midi: f.midi, start: f.t, end: f.t + hop, sum: f.midi, frames: [f] });
    } else {
      last.end = f.t + hop;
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

  const heard = hearTargets(track.midi, hop, targets);
  const pairs = heard.flatMap((d, i) => (d && !d.held ? [{ x: targets[i].start, y: d.start }] : []));
  const { a, b } = fitTempo(pairs);

  const notes: NoteAnalysis[] = targets.slice(0, heard.length).map((tg, i) => {
    const d = heard[i];
    const timed = d && !d.held;
    const at = a + b * tg.start;
    const dur = b * tg.dur;
    const centsOff = d ? Math.round((d.midi - tg.midi) * 100) : 0;
    const absC = Math.abs(centsOff);
    return {
      index: i,
      targetNote: tg.note,
      targetMidi: tg.midi,
      startTime: timed ? d.start : at,
      endTime: timed ? d.end : at + dur,
      expectedStart: at,
      expectedDur: dur,
      detectedMidi: d ? Number(d.midi.toFixed(2)) : null,
      centsOff,
      held: !!d?.held,
      timingMs: timed ? Math.round((d.start - at) * 1000) : 0,
      durationRatio: timed ? Number(Math.min(10, (d.end - d.start) / Math.max(0.1, dur)).toFixed(2)) : d ? 1 : 0,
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
