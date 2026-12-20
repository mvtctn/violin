"use client";
import { audio } from "./engine";

/** Nhận cao độ từ micro bằng tự tương quan (autocorrelation) có nội suy parabol. */
export function detectPitch(buf: Float32Array, sampleRate: number): { freq: number; clarity: number; rms: number } | null {
  let size = buf.length;
  let rms = 0;
  for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / size);
  if (rms < 0.008) return null;

  // Cắt phần đầu/cuối yếu để giảm nhiễu
  let r1 = 0;
  let r2 = size - 1;
  const thr = 0.2;
  for (let i = 0; i < size / 2; i++) if (Math.abs(buf[i]) < thr) { r1 = i; break; }
  for (let i = 1; i < size / 2; i++) if (Math.abs(buf[size - i]) < thr) { r2 = size - i; break; }
  const b = buf.slice(r1, r2);
  size = b.length;
  if (size < 256) return null;

  const minLag = Math.floor(sampleRate / 1600);
  const maxLag = Math.min(Math.floor(sampleRate / 150), size - 1);
  const c = new Float32Array(maxLag + 1);
  for (let lag = 0; lag <= maxLag; lag++) {
    let s = 0;
    for (let j = 0; j < size - lag; j++) s += b[j] * b[j + lag];
    c[lag] = s;
  }
  let d = 0;
  while (d < maxLag && c[d] > c[d + 1]) d++;
  d = Math.max(d, minLag);
  let maxV = -1;
  let maxP = -1;
  for (let i = d; i <= maxLag; i++) if (c[i] > maxV) { maxV = c[i]; maxP = i; }
  if (maxP <= 0 || maxP >= maxLag) return null;
  const x1 = c[maxP - 1], x2 = c[maxP], x3 = c[maxP + 1];
  const a = (x1 + x3 - 2 * x2) / 2;
  const bb = (x3 - x1) / 2;
  const T0 = a ? maxP - bb / (2 * a) : maxP;
  const clarity = c[0] ? maxV / c[0] : 0;
  if (clarity < 0.55) return null;
  return { freq: sampleRate / T0, clarity, rms };
}

export class Mic {
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private buf = new Float32Array(2048);
  level = 0;

  async start() {
    const c = audio();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const src = c.createMediaStreamSource(this.stream);
    this.analyser = c.createAnalyser();
    this.analyser.fftSize = 2048;
    src.connect(this.analyser);
    return this.stream;
  }

  read() {
    if (!this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this.buf);
    const r = detectPitch(this.buf, this.analyser.context.sampleRate);
    let s = 0;
    for (let i = 0; i < this.buf.length; i += 8) s += this.buf[i] * this.buf[i];
    this.level = Math.min(1, Math.sqrt(s / (this.buf.length / 8)) * 6);
    return r;
  }

  get mediaStream() {
    return this.stream;
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.analyser?.disconnect();
    this.analyser = null;
  }
}
