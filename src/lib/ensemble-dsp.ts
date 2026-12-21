/**
 * Pure DSP & multitrack clip math utilities (zero browser-only imports at top level).
 * Used by both studio UI, OfflineAudioContext renderer, and Node unit tests.
 */

export type ClipData = {
  id: string;
  partId: string;
  takeId: string;
  startMs: number;
  inMs: number;
  outMs: number;
  gainDb: number;
  fadeInMs: number;
  fadeOutMs: number;
  muted: boolean;
  sortOrder: number;
};

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

export function linearToDb(lin: number): number {
  if (lin <= 1e-6) return -120;
  return 20 * Math.log10(lin);
}

export function clipDurationMs(c: Pick<ClipData, "inMs" | "outMs">): number {
  return Math.max(0, c.outMs - c.inMs);
}

/** Trim clip safely keeping minimum length 50 ms. */
export function trimClip(c: ClipData, newInMs: number, newOutMs: number, takeMaxMs: number): ClipData {
  const clampedIn = Math.max(0, Math.min(takeMaxMs - 50, Math.round(newInMs)));
  const clampedOut = Math.max(clampedIn + 50, Math.min(takeMaxMs, Math.round(newOutMs)));
  const deltaStart = clampedIn - c.inMs;
  return {
    ...c,
    startMs: Math.max(0, c.startMs + deltaStart),
    inMs: clampedIn,
    outMs: clampedOut,
  };
}

/** Split clip at timeline position `atMs` into two non-destructive clips with 10 ms crossfade. */
export function splitClipAt(c: ClipData, atMs: number, newRightId: string): [ClipData, ClipData] | null {
  const dur = clipDurationMs(c);
  if (atMs <= c.startMs + 50 || atMs >= c.startMs + dur - 50) return null;
  const cutOffset = Math.round(atMs - c.startMs);
  const left: ClipData = {
    ...c,
    outMs: c.inMs + cutOffset,
    fadeOutMs: Math.max(10, Math.min(c.fadeOutMs, cutOffset)),
  };
  const right: ClipData = {
    ...c,
    id: newRightId,
    startMs: c.startMs + cutOffset,
    inMs: c.inMs + cutOffset,
    fadeInMs: Math.max(10, Math.min(c.fadeInMs, dur - cutOffset)),
  };
  return [left, right];
}

/** Apply latency compensation when placing a take on the timeline (never negative). */
export function compensatedStartMs(intendedStartMs: number, latencyMs: number): number {
  return Math.max(0, Math.round(intendedStartMs - latencyMs));
}

/** Compute compact peak waveform (0..100 integer array, ≤ maxPoints). */
export function computePeaks(samples: Float32Array, maxPoints = 400): number[] {
  if (!samples.length) return [];
  const count = Math.min(maxPoints, Math.max(16, Math.ceil(samples.length / 256)));
  const block = Math.floor(samples.length / count);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    let peak = 0;
    const start = i * block;
    const end = i === count - 1 ? samples.length : Math.min(samples.length, start + block);
    for (let j = start; j < end; j++) {
      const a = Math.abs(samples[j]);
      if (a > peak) peak = a;
    }
    out.push(Math.min(100, Math.round(peak * 100)));
  }
  return out;
}

/**
 * Estimate sample offset between reference signal and recorded signal using normalized cross-correlation.
 * Returns lag in milliseconds (positive = recorded lags behind reference).
 */
export function estimateLagMs(
  ref: Float32Array,
  rec: Float32Array,
  sampleRate: number,
  maxLagMs = 250,
): number {
  const maxLag = Math.min(Math.floor((maxLagMs / 1000) * sampleRate), Math.floor(Math.min(ref.length, rec.length) / 2));
  const len = Math.min(ref.length, rec.length, Math.floor(sampleRate * 4));
  let bestLag = 0;
  let bestScore = -Infinity;
  const step = Math.max(1, Math.floor(sampleRate / 4000)); // fast downsample search
  for (let lag = -maxLag; lag <= maxLag; lag += step) {
    let dot = 0;
    let e1 = 0;
    let e2 = 0;
    for (let i = 0; i < len; i += step) {
      const j = i + lag;
      if (j < 0 || j >= rec.length) continue;
      const a = ref[i];
      const b = rec[j];
      dot += a * b;
      e1 += a * a;
      e2 += b * b;
    }
    const norm = Math.sqrt(e1 * e2);
    const score = norm > 1e-8 ? dot / norm : 0;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  return Math.round((bestLag / sampleRate) * 1000);
}

type BiquadCoeffs = { b0: number; b1: number; b2: number; a1: number; a2: number };

function applyBiquad(input: Float32Array, c: BiquadCoeffs): Float32Array {
  const out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    out[i] = y0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
  }
  return out;
}

/** ITU-R BS.1770-4 K-weighting stage 1 (high-shelf pre-filter) and stage 2 (RLB high-pass). */
function bs1770Coeffs(sampleRate: number): [BiquadCoeffs, BiquadCoeffs] {
  // Stage 1: high-shelf
  const f0 = 1681.974450955533;
  const G = 3.999843853973347;
  const Q1 = 0.7071752369554196;
  const K1 = Math.tan((Math.PI * f0) / sampleRate);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  const a0_1 = 1 + K1 / Q1 + K1 * K1;
  const stage1: BiquadCoeffs = {
    b0: (Vh + (Vb * K1) / Q1 + K1 * K1) / a0_1,
    b1: (2 * (K1 * K1 - Vh)) / a0_1,
    b2: (Vh - (Vb * K1) / Q1 + K1 * K1) / a0_1,
    a1: (2 * (K1 * K1 - 1)) / a0_1,
    a2: (1 - K1 / Q1 + K1 * K1) / a0_1,
  };

  // Stage 2: RLB high-pass
  const f0_2 = 38.13547087602444;
  const Q2 = 0.5003270373238773;
  const K2 = Math.tan((Math.PI * f0_2) / sampleRate);
  const a0_2 = 1 + K2 / Q2 + K2 * K2;
  const stage2: BiquadCoeffs = {
    b0: 1 / a0_2,
    b1: -2 / a0_2,
    b2: 1 / a0_2,
    a1: (2 * (K2 * K2 - 1)) / a0_2,
    a2: (1 - K2 / Q2 + K2 * K2) / a0_2,
  };

  return [stage1, stage2];
}

/**
 * Integrated loudness per ITU-R BS.1770-4 (K-weighting + 400 ms blocks w/ 75% overlap +
 * absolute gate -70 LUFS + relative gate -10 LU).
 */
export function estimateLufs(channels: Float32Array[], sampleRate = 48000): number {
  if (!channels.length || !channels[0].length) return -70;
  const len = channels[0].length;
  const [c1, c2] = bs1770Coeffs(sampleRate);
  const weighted = channels.map((ch) => applyBiquad(applyBiquad(ch, c1), c2));

  const blockSamples = Math.max(1, Math.round(0.4 * sampleRate));
  const hopSamples = Math.max(1, Math.round(0.1 * sampleRate));

  const blockPowers: number[] = [];
  if (len < blockSamples) {
    // Shorter than 400 ms: single un-gated fallback block
    let sum = 0;
    for (const ch of weighted) {
      let s = 0;
      for (let i = 0; i < ch.length; i++) s += ch[i] * ch[i];
      sum += s / Math.max(1, ch.length);
    }
    if (sum < 1e-10) return -70;
    return Number((-0.691 + 10 * Math.log10(sum)).toFixed(2));
  }

  for (let start = 0; start + blockSamples <= len; start += hopSamples) {
    let chSum = 0;
    for (const ch of weighted) {
      let s = 0;
      for (let i = start; i < start + blockSamples; i++) s += ch[i] * ch[i];
      chSum += s / blockSamples;
    }
    blockPowers.push(chSum);
  }

  // Absolute gating at -70 LUFS
  const absThreshold = Math.pow(10, (-70 + 0.691) / 10);
  const absGated = blockPowers.filter((z) => z > absThreshold);
  if (!absGated.length) return -70;
  const absMean = absGated.reduce((a, b) => a + b, 0) / absGated.length;
  const relThreshold = absMean * Math.pow(10, -10 / 10);

  // Relative gating at -10 LU below ungated average
  const relGated = absGated.filter((z) => z > relThreshold);
  if (!relGated.length) return -70;
  const finalMean = relGated.reduce((a, b) => a + b, 0) / relGated.length;
  if (finalMean < 1e-10) return -70;
  return Number((-0.691 + 10 * Math.log10(finalMean)).toFixed(2));
}

/** Compute gain multiplier needed to normalize buffer peak to target dBFS (default -1 dBFS). */
export function peakNormalizeGain(channels: Float32Array[], targetDbfs = -1): number {
  let peak = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const a = Math.abs(ch[i]);
      if (a > peak) peak = a;
    }
  }
  if (peak <= 1e-6) return 1;
  return dbToLinear(targetDbfs) / peak;
}

/** Smooth RMS noise gate (threshold <= -65 dB acts as bypass so quiet violin phrasing stays intact). */
export function applyNoiseGate(samples: Float32Array, sampleRate: number, thresholdDb = -65): Float32Array {
  if (thresholdDb <= -65 || !samples.length) return samples;
  const thresh = dbToLinear(thresholdDb);
  const out = new Float32Array(samples.length);
  const attackCoef = Math.exp(-1 / Math.max(1, 0.004 * sampleRate));
  const releaseCoef = Math.exp(-1 / Math.max(1, 0.08 * sampleRate));
  let env = 0;
  let gain = 1;
  for (let i = 0; i < samples.length; i++) {
    const x = Math.abs(samples[i]);
    env = x > env ? x + (env - x) * attackCoef : x + (env - x) * releaseCoef;
    const target = env >= thresh ? 1 : 0.06; // -24 dB gentle attenuation avoids harsh pumping
    gain = target > gain ? target + (gain - target) * attackCoef : target + (gain - target) * releaseCoef;
    out[i] = samples[i] * gain;
  }
  return out;
}

/** Undo/Redo stack (default capacity 100 steps). */
export class HistoryStack<T> {
  private past: T[] = [];
  private future: T[] = [];
  constructor(private readonly maxSteps = 100) {}

  push(snapshot: T) {
    this.past.push(snapshot);
    if (this.past.length > this.maxSteps) this.past.shift();
    this.future = [];
  }

  undo(current: T): T | null {
    if (!this.past.length) return null;
    this.future.push(current);
    return this.past.pop()!;
  }

  redo(current: T): T | null {
    if (!this.future.length) return null;
    this.past.push(current);
    return this.future.pop()!;
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
}

/** Optimistic concurrency check helper for mix_version. */
export function checkMixVersion(expected: number, actual: number): { ok: true; next: number } | { ok: false; conflict: number } {
  if (expected !== actual) return { ok: false, conflict: actual };
  return { ok: true, next: actual + 1 };
}

/** Snap timeline ms to bar/beat/eighth grid. */
export function snapMs(ms: number, bpm: number, beatsPerBar: number, grid: "bar" | "beat" | "eighth" | "off"): number {
  if (grid === "off") return Math.max(0, Math.round(ms));
  const beatMs = 60_000 / Math.max(1, bpm);
  const unit = grid === "bar" ? beatMs * beatsPerBar : grid === "beat" ? beatMs : beatMs / 2;
  return Math.max(0, Math.round(Math.round(ms / unit) * unit));
}

/** Encode stereo/mono Float32 channels into 16-bit or 24-bit PCM WAV Blob. */
export function encodePcmWav(channels: Float32Array[], sampleRate: number, bitDepth: 16 | 24 = 16): ArrayBuffer {
  const numCh = channels.length;
  const len = channels[0]?.length ?? 0;
  const bytesPerSample = bitDepth / 8;
  const dataSize = len * numCh * bytesPerSample;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numCh * bytesPerSample, true);
  view.setUint16(32, numCh * bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let off = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < numCh; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      if (bitDepth === 16) {
        view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        off += 2;
      } else {
        const v = Math.round(s < 0 ? s * 0x800000 : s * 0x7fffff);
        view.setUint8(off, v & 0xff);
        view.setUint8(off + 1, (v >> 8) & 0xff);
        view.setUint8(off + 2, (v >> 16) & 0xff);
        off += 3;
      }
    }
  }
  return ab;
}
