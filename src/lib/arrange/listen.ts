import { audio } from "@/lib/audio/engine";
import { listen, TranscribeError, type Heard } from "./transcribe";

const RATE = 22050;

export type Clip = { samples: Float32Array; sampleRate: number; seconds: number };

/** Giải mã về một kênh 22 kHz: đủ cho việc nhận nốt và nhẹ bộ nhớ hơn hẳn với tệp dài. */
export async function decodeClip(blob: Blob): Promise<Clip | null> {
  const bytes = await blob.arrayBuffer();
  let buf: AudioBuffer | null = null;
  try {
    // decodeAudioData lấy mất vùng nhớ, nên đưa bản sao để còn đường lùi
    buf = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes.slice(0));
  } catch {
    buf = await audio().decodeAudioData(bytes).catch(() => null);
  }
  if (!buf) return null;
  const samples = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) samples[i] += d[i] / buf.numberOfChannels;
  }
  return { samples, sampleRate: buf.sampleRate, seconds: buf.duration };
}

/** Mức âm lượng theo từng đoạn, để vẽ sóng âm cho người dùng chọn chỗ bắt đầu. */
export function loudness(clip: Clip, bars: number): number[] {
  const step = clip.samples.length / bars;
  const out: number[] = [];
  for (let b = 0; b < bars; b++) {
    let e = 0;
    let n = 0;
    for (let i = Math.floor(b * step); i < Math.floor((b + 1) * step); i += 7, n++) e += clip.samples[i] ** 2;
    out.push(Math.sqrt(e / Math.max(1, n)));
  }
  const top = Math.max(1e-6, ...out);
  return out.map((v) => v / top);
}

type Options = { clickOrigin: number | null; signal: AbortSignal; onProgress: (p: number) => void };

/** Nhận nốt ở luồng riêng để màn hình không bị đứng, nhất là trên điện thoại. */
export async function hearNotes(samples: Float32Array, sampleRate: number, opts: Options): Promise<Heard> {
  try {
    return await inWorker(samples, sampleRate, opts);
  } catch (e) {
    if (e instanceof TranscribeError || opts.signal.aborted) throw e;
    return listen(samples, sampleRate, { clickOrigin: opts.clickOrigin }); // trình duyệt không chạy được worker
  }
}

type Reply = { progress?: number; heard?: Heard; error?: TranscribeError["code"] | "failed" };

function inWorker(samples: Float32Array, sampleRate: number, { clickOrigin, signal, onProgress }: Options): Promise<Heard> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("./listen.worker.ts", import.meta.url), { type: "module" });
    const quit = () => {
      w.terminate();
      signal.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      quit();
      reject(new DOMException("aborted", "AbortError"));
    };
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort);
    w.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.progress !== undefined) return onProgress(data.progress);
      quit();
      if (data.heard) resolve(data.heard);
      else reject(data.error && data.error !== "failed" ? new TranscribeError(data.error) : new Error("worker_failed"));
    };
    w.onerror = () => {
      quit();
      reject(new Error("worker_failed"));
    };
    w.postMessage({ samples, sampleRate, clickOrigin });
  });
}
