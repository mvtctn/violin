"use client";
/**
 * Phân tích bản ghi âm hoàn toàn trên trình duyệt (không gửi file âm thanh lên server):
 * - Tách nốt bằng onset detection (RMS energy flux)
 * - Đo cao độ bằng thuật toán YIN (cùng nguyên lý với AudioWorklet)
 * - Căn chỉnh chuỗi nốt bằng DTW đơn giản
 * - Tính lệch cent, sai thời điểm (ms), vibrato (Hz / cent), độ ổn định âm sắc & nhiễu cao tần
 */
import { midiToFreq, noteToMidi, parseSeq } from "@/lib/music";
import type { Song } from "@/content/songs";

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
  targetCount: number;
};

function yinPitch(buf: Float32Array, sr: number): { freq: number; clarity: number; rms: number } | null {
  const half = Math.floor(buf.length / 2);
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.008) return null;

  const minTau = Math.max(8, Math.floor(sr / 1800));
  const maxTau = Math.min(half - 1, Math.floor(sr / 140));
  const d = new Float32Array(maxTau + 1);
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

function buildTargets(song?: Song, targetNotes?: string[], bpm = 80): { note: string; midi: number; start: number; dur: number }[] {
  const out: { note: string; midi: number; start: number; dur: number }[] = [];
  if (song) {
    const spb = 60 / song.bpm;
    let t = 0;
    for (const m of song.measures.slice(0, 16)) {
      for (const ev of parseSeq(m.n)) {
        if (ev.note) out.push({ note: ev.note, midi: noteToMidi(ev.note), start: t, dur: ev.beats * spb });
        t += ev.beats * spb;
      }
    }
    return out;
  }
  if (targetNotes?.length) {
    const spb = 60 / bpm;
    targetNotes.forEach((n, i) => out.push({ note: n, midi: noteToMidi(n), start: i * spb, dur: spb }));
  }
  return out;
}

/** DTW đơn giản căn chỉnh nốt phát hiện được với nốt mục tiêu. */
function alignDTW(detected: { midi: number; start: number; end: number }[], targets: { midi: number }[]): number[] {
  const n = detected.length;
  const m = targets.length;
  if (!n || !m) return targets.map(() => -1);
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity));
  dp[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = Math.min(24, Math.abs(detected[i - 1].midi - targets[j - 1].midi));
      dp[i][j] = cost + Math.min(dp[i - 1][j - 1], dp[i - 1][j] + 1.5, dp[i][j - 1] + 1.5);
    }
  }
  const map = targets.map(() => -1);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    map[j - 1] = i - 1;
    const d = dp[i - 1][j - 1];
    const u = dp[i - 1][j];
    const l = dp[i][j - 1];
    if (d <= u && d <= l) {
      i--;
      j--;
    } else if (u <= l) {
      i--;
    } else {
      j--;
    }
  }
  return map;
}

export async function analyzeAudioBlob(blob: Blob, opts: { song?: Song; targetNotes?: string[]; bpm?: number } = {}): Promise<AnalysisReport> {
  const ctx = new AudioContext();
  const arr = await blob.arrayBuffer();
  const audioBuf = await ctx.decodeAudioData(arr);
  void ctx.close().catch(() => undefined);

  const ch = audioBuf.getChannelData(0);
  const sr = audioBuf.sampleRate;
  const win = 2048;
  const hop = Math.max(512, Math.floor(sr * 0.03)); // ~30ms/frame

  const frames: PitchFrame[] = [];
  const rmsArr: number[] = [];
  let scratchSum = 0;
  let voiced = 0;

  for (let pos = 0; pos + win < ch.length; pos += hop) {
    const slice = ch.subarray(pos, pos + win);
    const res = yinPitch(slice, sr);
    const t = pos / sr;
    if (res) {
      const midi = 69 + 12 * Math.log2(res.freq / 440);
      frames.push({ t, freq: res.freq, midi, rms: res.rms, clarity: res.clarity });
      rmsArr.push(res.rms);
      scratchSum += highFreqRatio(slice);
      voiced++;
    }
  }

  // Tách nốt bằng onset (bước nhảy năng lượng hoặc đổi cao độ > 0.7 bán cung)
  const segments: { midi: number; start: number; end: number; frames: PitchFrame[] }[] = [];
  for (const f of frames) {
    const last = segments[segments.length - 1];
    const gap = last ? f.t - last.end : 99;
    const jump = last ? Math.abs(f.midi - last.midi) : 99;
    if (!last || gap > 0.14 || jump > 0.75) {
      segments.push({ midi: f.midi, start: f.t, end: f.t + hop / sr, frames: [f] });
    } else {
      last.end = f.t + hop / sr;
      last.frames.push(f);
      last.midi = last.frames.reduce((s, x) => s + x.midi, 0) / last.frames.length;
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
    const mean = seg.midi;
    const cents = seg.frames.map((f) => (f.midi - mean) * 100);
    const maxC = Math.max(...cents);
    const minC = Math.min(...cents);
    const width = maxC - minC;
    if (width >= 15 && width <= 120) {
      let crossings = 0;
      for (let i = 1; i < cents.length; i++) if ((cents[i] >= 0) !== (cents[i - 1] >= 0)) crossings++;
      const rate = crossings / 2 / dur;
      if (rate >= 3 && rate <= 9) {
        vibRateSum += rate;
        vibWidthSum += width / 2;
        vibCount++;
      }
    }
  }

  const targets = buildTargets(opts.song, opts.targetNotes, opts.bpm);
  const alignment = alignDTW(detected, targets);
  const offset = detected[0] && targets[0] ? detected[0].start - targets[0].start : 0;

  const notes: NoteAnalysis[] = targets.map((tg, i) => {
    const di = alignment[i];
    const d = di >= 0 ? detected[di] : null;
    const centsOff = d ? Math.round((d.midi - tg.midi) * 100) : 0;
    const timingMs = d ? Math.round((d.start - offset - tg.start) * 1000) : 0;
    const durRatio = d ? Number(((d.end - d.start) / Math.max(0.1, tg.dur)).toFixed(2)) : 0;
    const absC = Math.abs(centsOff);
    const status: "good" | "warn" | "bad" = !d ? "bad" : absC <= 22 ? "good" : absC <= 45 ? "warn" : "bad";
    return {
      index: i,
      targetNote: tg.note,
      targetMidi: tg.midi,
      startTime: d ? d.start : tg.start + offset,
      endTime: d ? d.end : tg.start + offset + tg.dur,
      expectedStart: tg.start,
      expectedDur: tg.dur,
      detectedMidi: d ? Number(d.midi.toFixed(2)) : null,
      centsOff,
      timingMs,
      durationRatio: durRatio,
      status,
    };
  });

  // Điểm tổng
  const avgRms = rmsArr.length ? rmsArr.reduce((a, b) => a + b, 0) / rmsArr.length : 0;
  const rmsVar = rmsArr.length ? Math.sqrt(rmsArr.reduce((s, r) => s + (r - avgRms) ** 2, 0) / rmsArr.length) : 0;
  const volumeEvenness = avgRms > 0 ? Math.max(0, Math.min(100, Math.round((1 - rmsVar / avgRms) * 100))) : 0;
  const scratchRatio = voiced ? Number((scratchSum / voiced).toFixed(2)) : 0;

  const pitchStab = detected.length
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            100 -
              detected.reduce((s, seg) => {
                const sd = Math.sqrt(seg.frames.reduce((a, f) => a + ((f.midi - seg.midi) * 100) ** 2, 0) / Math.max(1, seg.frames.length));
                return s + Math.min(60, sd);
              }, 0) /
                detected.length,
          ),
        ),
      )
    : 0;

  const pitchScore = notes.length
    ? Math.round(
        notes.reduce((s, n) => s + (n.detectedMidi === null ? 0 : Math.max(0, 100 - Math.abs(n.centsOff) * 1.6)), 0) / notes.length,
      )
    : pitchStab;

  const rhythmScore = notes.length
    ? Math.round(
        notes.reduce((s, n) => s + (n.detectedMidi === null ? 0 : Math.max(0, 100 - Math.abs(n.timingMs) * 0.15)), 0) / notes.length,
      )
    : volumeEvenness;

  const toneScore = Math.max(0, Math.min(100, Math.round(pitchStab * 0.45 + volumeEvenness * 0.35 + (1 - scratchRatio) * 20)));

  return {
    durationSec: Number(audioBuf.duration.toFixed(2)),
    pitchScore,
    rhythmScore,
    toneScore,
    vibratoRateHz: vibCount ? Number((vibRateSum / vibCount).toFixed(1)) : 0,
    vibratoWidthCents: vibCount ? Math.round(vibWidthSum / vibCount) : 0,
    pitchStability: pitchStab,
    scratchRatio,
    volumeEvenness,
    frames: frames.filter((_, idx) => idx % 2 === 0).slice(0, 400),
    notes,
    detectedCount: detected.length,
    targetCount: targets.length,
  };
}

export { midiToFreq };
