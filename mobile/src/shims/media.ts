import { Directory, File as FsFile, Paths } from "expo-file-system";
import { BaseAudioContext } from "react-native-audio-api";
import { MicStream, type Chunk } from "../lib/mic-stream";

/* ---------- Blob trong bộ nhớ ---------- */

type Part = ArrayBuffer | ArrayBufferView | MemBlob | string;
const bytesOf = (p: Part): Uint8Array =>
  typeof p === "string" ? new TextEncoder().encode(p) : p instanceof MemBlob ? p.data : ArrayBuffer.isView(p) ? new Uint8Array(p.buffer, p.byteOffset, p.byteLength) : new Uint8Array(p);

export class MemBlob {
  readonly data: Uint8Array;
  readonly type: string;
  constructor(parts: Part[] = [], o: { type?: string } = {}) {
    const all = parts.map(bytesOf);
    this.data = new Uint8Array(all.reduce((n, b) => n + b.length, 0));
    let at = 0;
    for (const b of all) {
      this.data.set(b, at);
      at += b.length;
    }
    this.type = o.type ?? "";
  }
  get size() {
    return this.data.length;
  }
  async arrayBuffer() {
    return this.data.slice().buffer as ArrayBuffer;
  }
  async bytes() {
    return this.data.slice();
  }
  async text() {
    return new TextDecoder().decode(this.data);
  }
  slice(from?: number, to?: number, type?: string) {
    return new MemBlob([this.data.slice(from, to)], { type: type ?? this.type });
  }
}
export class MemFile extends MemBlob {
  readonly lastModified = Date.now();
  constructor(
    parts: Part[],
    readonly name: string,
    o?: { type?: string },
  ) {
    super(parts, o);
  }
}

/* URL.createObjectURL: giữ blob theo địa chỉ, trình phát và nút lưu tệp đọc lại bằng fetch. */
const urls = new Map<string, MemBlob>();
let seq = 0;
export const blobAt = (url: string) => urls.get(url);
const Url = URL as unknown as { createObjectURL: (b: MemBlob) => string; revokeObjectURL: (u: string) => void };
Url.createObjectURL = (b) => {
  const u = `blob:violit/${++seq}`;
  urls.set(u, b);
  return u;
};
Url.revokeObjectURL = (u) => void urls.delete(u);

/** Tệp tạm trong bộ nhớ đệm, để chia sẻ hoặc mở bằng ứng dụng khác. */
export function cacheFile(b: MemBlob, name: string): string {
  const dir = new Directory(Paths.cache, "share");
  if (!dir.exists) dir.create({ intermediates: true });
  const f = new FsFile(dir, name.replace(/[\\/:*?"<>|]/g, "_"));
  if (f.exists) f.delete();
  f.create();
  f.write(b.data);
  return f.uri;
}

/* ---------- Micro ---------- */

class Track {
  readonly kind = "audio";
  enabled = true;
  readyState: "live" | "ended" = "live";
  onended: (() => void) | null = null;
  constructor(readonly mic: MicStream) {}
  getSettings() {
    return {};
  }
  addEventListener() {}
  removeEventListener() {}
  stop() {
    if (this.readyState === "ended") return;
    this.readyState = "ended";
    this.mic.close();
  }
}
class Stream {
  private track: Track;
  constructor(readonly mic: MicStream) {
    this.track = new Track(mic);
  }
  getTracks() {
    return [this.track];
  }
  getAudioTracks() {
    return [this.track];
  }
  getVideoTracks() {
    return [];
  }
}

export async function openMedia(c: MediaStreamConstraints): Promise<MediaStream> {
  const a = c.audio;
  return new Stream(await MicStream.open(typeof a === "object" && a.echoCancellation === true)) as unknown as MediaStream;
}
export const openMic = () => openMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
export const pickRecordMime = (_ua?: string) => "audio/mp4";
/** Giây từ lúc gọi start() tới mẫu đầu tiên trong tệp ghi. */
export const recordLag = (r: MediaRecorder) => (r as unknown as Recorder).lag;

/** MediaRecorder: ghi M4A bằng bộ mã hóa của máy; dữ liệu trả về một lần khi dừng. */
class Recorder {
  state: "inactive" | "recording" | "paused" = "inactive";
  readonly mimeType = "audio/mp4";
  ondataavailable: ((e: { data: MemBlob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onstart: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  lag = 0;
  private starting: Promise<void> = Promise.resolve();
  private bits: number;
  constructor(
    private stream: Stream,
    o?: { audioBitsPerSecond?: number },
  ) {
    // Bộ mã hóa AAC một kênh của nhiều máy từ chối mức quá thấp hoặc quá cao
    this.bits = Math.max(48_000, Math.min(160_000, o?.audioBitsPerSecond ?? 128_000));
  }
  static isTypeSupported(m: string) {
    return m.startsWith("audio/mp4");
  }
  start() {
    this.state = "recording";
    const { mic } = this.stream;
    const asked = mic.now();
    this.starting = (async () => {
      await mic.halt();
      if (this.state !== "recording") return;
      await mic.start(this.bits);
      await new Promise<void>((ok) => {
        const off = mic.listen(() => (off(), ok()));
        setTimeout(ok, 1200);
      });
      this.lag = Math.max(0, (mic.firstAt ?? asked) - asked);
      this.onstart?.();
    })().catch((e) => {
      this.state = "inactive";
      this.onerror?.(e);
    });
  }
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    // Màn hình thường đóng luồng micro ngay sau lệnh này: lấy tệp về trước
    this.files = this.stream.mic.halt();
    void this.finish();
  }
  private async finish() {
    const { mic } = this.stream;
    await this.starting;
    const paths = [...((await this.files) ?? []), ...(await mic.halt())];
    for (const p of paths) {
      const f = new FsFile(p.startsWith("file:") ? p : `file://${p}`);
      this.ondataavailable?.({ data: new MemBlob([await f.bytes()], { type: this.mimeType }) });
      f.delete();
    }
    this.onstop?.();
  }
  private files: Promise<string[]> | null = null;
}

const g = globalThis as unknown as Record<string, unknown>;
export function installMedia() {
  g.Blob = MemBlob;
  g.File = MemFile;
  g.MediaRecorder = Recorder;
  g.FileReader = class {
    result: string | null = null;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    readAsDataURL(b: MemBlob) {
      let s = "";
      for (let i = 0; i < b.data.length; i += 0x8000) s += String.fromCharCode(...b.data.subarray(i, i + 0x8000));
      this.result = `data:${b.type};base64,${btoa(s)}`;
      setTimeout(() => this.onload?.(), 0);
    }
  };
  (BaseAudioContext.prototype as unknown as Record<string, unknown>).createMediaStreamSource = createSource;
}

type Analyser = { fftSize: number; getFloatTimeDomainData: (out: Float32Array) => void };
/** Nguồn micro nối vào AnalyserNode: ghi đè hàm đọc sóng để lấy thẳng mẫu micro, đúng mốc giờ. */
function createSource(this: { currentTime: number; sampleRate: number }, s: Stream) {
  const offs: (() => void)[] = [];
  return {
    connect: (an: Analyser) => {
      const size = Math.max(an.fftSize, 32768);
      const ring = new Float32Array(size);
      let end = -Infinity;
      let rate = this.sampleRate;
      offs.push(
        s.mic.listen(({ samples, rate: r, end: t }: Chunk) => {
          const x = samples.length > size ? samples.subarray(samples.length - size) : samples;
          ring.copyWithin(0, x.length);
          ring.set(x, size - x.length);
          [end, rate] = [t, r];
        }),
      );
      an.getFloatTimeDomainData = (out) => {
        // Bộ đệm lớn dùng để đo thời điểm nên phần cuối chưa tới phải là khoảng lặng
        const gap = out.length < 8192 || end === -Infinity ? 0 : Math.max(0, Math.min(out.length, Math.round((this.currentTime - end) * rate)));
        out.fill(0);
        out.set(ring.subarray(size - out.length + gap));
      };
      return an;
    },
    disconnect: () => offs.splice(0).forEach((f) => f()),
  };
}
