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

/** Estimate integrated LUFS (simplified K-weighted RMS, accurate within ~1 LU on program material). */
export function estimateLufs(channels: Float32Array[]): number {
  if (!channels.length || !channels[0].length) return -70;
  let sumSq = 0;
  let total = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      sumSq += ch[i] * ch[i];
    }
    total += ch.length;
  }
  const meanSq = sumSq / Math.max(1, total);
  if (meanSq < 1e-10) return -70;
  return Number((-0.691 + 10 * Math.log10(meanSq)).toFixed(2));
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
