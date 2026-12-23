"use client";
import { audio } from "./engine";

export type PitchReading = { freq: number; clarity: number; rms: number };

/** Nhận cao độ từ micro bằng tự tương quan (dự phòng khi trình duyệt không hỗ trợ AudioWorklet). */
export function detectPitch(buf: Float32Array, sampleRate: number): PitchReading | null {
  let size = buf.length;
  let rms = 0;
  for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / size);
  if (rms < 0.008) return null;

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

/** Phát khi micro nghe thấy tiếng đàn, để đồng hồ luyện tập biết người học vẫn đang tập. */
export const PLAYING_EVENT = "violit:playing";
let lastPlaying = 0;
function announcePlaying() {
  const now = Date.now();
  if (now - lastPlaying < 10_000) return;
  lastPlaying = now;
  window.dispatchEvent(new Event(PLAYING_EVENT));
}

export class Mic {
  private stream: MediaStream | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private worklet: AudioWorkletNode | null = null;
  private silentGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private buf = new Float32Array(2048);
  private lastPitch: PitchReading | null = null;
  private lastTime = 0;
  level = 0;
  /** Nhận mọi lần đo kèm giờ của AudioContext, để chấm theo thời điểm tiếng đàn vang lên chứ không theo khung hình. */
  onReading: ((t: number, pitch: PitchReading | null) => void) | null = null;

  async start() {
    const c = audio();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.src = c.createMediaStreamSource(this.stream);

    if (typeof AudioWorkletNode !== "undefined" && c.audioWorklet) {
      try {
        await c.audioWorklet.addModule("/worklets/pitch-processor.js?v=2");
        const node = new AudioWorkletNode(c, "pitch-processor");
        node.port.onmessage = (e: MessageEvent<{ pitch: PitchReading | null; rms: number; t: number }>) => {
          this.level = Math.min(1, e.data.rms * 6);
          this.onReading?.(e.data.t, e.data.pitch);
          if (e.data.pitch) {
            this.lastPitch = e.data.pitch;
            this.lastTime = performance.now();
            announcePlaying();
          } else if (performance.now() - this.lastTime > 120) {
            this.lastPitch = null;
          }
        };
        // Giữ đồ thị AudioWorklet chạy nhưng không phát tiếng micro ra loa
        this.silentGain = c.createGain();
        this.silentGain.gain.value = 0;
        this.src.connect(node).connect(this.silentGain).connect(c.destination);
        this.worklet = node;
        return this.stream;
      } catch {
        /* Fallback về AnalyserNode nếu worklet lỗi */
      }
    }

    this.analyser = c.createAnalyser();
    this.analyser.fftSize = 2048;
    this.src.connect(this.analyser);
    return this.stream;
  }

  read(): PitchReading | null {
    if (this.worklet) {
      if (performance.now() - this.lastTime > 180) return null;
      return this.lastPitch;
    }
    if (!this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this.buf);
    const r = detectPitch(this.buf, this.analyser.context.sampleRate);
    let s = 0;
    for (let i = 0; i < this.buf.length; i += 8) s += this.buf[i] * this.buf[i];
    this.level = Math.min(1, Math.sqrt(s / (this.buf.length / 8)) * 6);
    this.onReading?.(this.analyser.context.currentTime - this.buf.length / 2 / this.analyser.context.sampleRate, r);
    if (r) announcePlaying();
    return r;
  }

  get mediaStream() {
    return this.stream;
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.worklet?.disconnect();
    this.worklet = null;
    this.silentGain?.disconnect();
    this.silentGain = null;
    this.src?.disconnect();
    this.src = null;
    this.analyser?.disconnect();
    this.analyser = null;
    this.lastPitch = null;
  }
}
