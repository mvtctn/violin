import { MicStream, type Chunk } from "../lib/mic-stream";

export type PitchReading = { freq: number; clarity: number; rms: number };
export const PLAYING_EVENT = "violit:playing";
let lastPlaying = 0;
function announcePlaying() {
  const now = Date.now();
  if (now - lastPlaying < 10_000) return;
  lastPlaying = now;
  window.dispatchEvent(new Event(PLAYING_EVENT));
}

const SIZE = 2048;
const HALF = 1024;
const HOP = 1024;
const yin = new Float32Array(HALF);

/** Cùng thuật toán YIN và cùng ngưỡng với public/worklets/pitch-processor.js của bản web. */
export function detectPitch(buf: Float32Array, sr: number): { pitch: PitchReading | null; rms: number } {
  let rms = 0;
  for (let i = 0; i < SIZE; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.007) return { pitch: null, rms };
  const minTau = Math.max(8, Math.floor(sr / 1800));
  const maxTau = Math.min(HALF - 1, Math.floor(sr / 150));
  yin[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let j = 0; j < HALF; j++) {
      const d = buf[j] - buf[j + tau];
      sum += d * d;
    }
    run += sum;
    yin[tau] = run > 0 ? (sum * tau) / run : 1;
  }
  let est = -1;
  for (let tau = minTau; tau < maxTau; tau++) {
    if (yin[tau] < 0.28) {
      while (tau + 1 < maxTau && yin[tau + 1] < yin[tau]) tau++;
      est = tau;
      break;
    }
  }
  if (est === -1) {
    let min = 1;
    for (let tau = minTau; tau < maxTau; tau++) if (yin[tau] < min) ((min = yin[tau]), (est = tau));
    if (min > 0.38 || est <= 0) return { pitch: null, rms };
  }
  let better = est;
  if (est > minTau && est < maxTau - 1) {
    const [a, b, c] = [yin[est - 1], yin[est], yin[est + 1]];
    const den = 2 * (2 * b - c - a);
    if (den !== 0) better = est + (c - a) / den;
  }
  const clarity = Math.max(0, Math.min(1, 1 - yin[est]));
  return { pitch: clarity < 0.62 ? null : { freq: sr / better, clarity, rms }, rms };
}

/** Micro của máy. Giao diện giống lớp Mic của web để các màn hình chấm điểm dùng chung mã. */
export class Mic {
  private mic: MicStream | null = null;
  private ring = new Float32Array(SIZE);
  private fill = 0;
  private fresh = 0;
  private last: PitchReading | null = null;
  private lastTime = 0;
  level = 0;
  onReading: ((t: number, pitch: PitchReading | null) => void) | null = null;

  async start() {
    this.mic = await MicStream.open();
    this.mic.listen((c) => this.push(c));
  }

  private push({ samples: x, rate: sr, end: now }: Chunk) {
    for (let at = 0; at < x.length; at += HOP) {
      const part = x.subarray(at, Math.min(x.length, at + HOP));
      this.ring.copyWithin(0, part.length);
      this.ring.set(part, SIZE - part.length);
      this.fill = Math.min(SIZE, this.fill + part.length);
      this.fresh += part.length;
      if (this.fill < SIZE || this.fresh < HOP / 2) continue;
      this.fresh = 0;
      const { pitch, rms } = detectPitch(this.ring, sr);
      this.level = Math.min(1, rms * 6);
      const end = now - (x.length - at - part.length) / sr;
      this.onReading?.(end - (SIZE - 600) / sr, pitch);
      if (pitch) {
        this.last = pitch;
        this.lastTime = performance.now();
        announcePlaying();
      }
    }
  }

  read(): PitchReading | null {
    return performance.now() - this.lastTime > 180 ? null : this.last;
  }

  stop() {
    this.mic?.close();
    this.mic = null;
    this.last = null;
    this.fill = 0;
  }
}
