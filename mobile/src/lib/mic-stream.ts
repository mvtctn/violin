import { AudioRecorder, FileFormat, FilePreset } from "react-native-audio-api";
import { audio } from "@/lib/audio/engine";
import { askMic, micClosed, micOpened } from "../shims/session";

/** Đoạn âm thanh từ micro. `end` = giờ âm thanh (AudioContext) ứng với mẫu cuối cùng. */
export type Chunk = { samples: Float32Array; rate: number; end: number };

const HOP = 1024;

/** Một lượt mở micro. Bộ chấm điểm, vẽ mức âm và máy ghi âm đều lấy tiếng từ đây. */
export class MicStream {
  private rec: AudioRecorder | null = null;
  private readers = new Set<(c: Chunk) => void>();
  /** Độ lệch nhỏ nhất giữa giờ nhận và số mẫu đã nhận: lọc phần chờ của luồng JS khỏi mốc giờ. */
  private base = Infinity;
  private count = 0;
  private opened = false;
  /** Giờ âm thanh của mẫu đầu tiên trong tệp đang ghi. */
  firstAt: number | null = null;

  constructor(private voice = false) {}

  get live() {
    return this.rec !== null;
  }

  static async open(voice = false): Promise<MicStream> {
    if (!(await askMic())) throw new DOMException("Microphone permission denied", "NotAllowedError");
    const s = new MicStream(voice);
    await s.start();
    return s;
  }

  listen(f: (c: Chunk) => void) {
    this.readers.add(f);
    return () => void this.readers.delete(f);
  }

  /** `bitRate`: ghi thêm ra tệp M4A. */
  async start(bitRate?: number) {
    const c = audio();
    const rec = new AudioRecorder({ androidInputPreset: this.voice ? "voiceCommunication" : "unprocessed", iosVoiceProcessing: this.voice });
    if (bitRate) rec.enableFileOutput({ format: FileFormat.M4A, channelCount: 1, preset: { ...FilePreset.Medium, sampleRate: 48000, bitRate }, fileName: `take_${Date.now()}`, subDirectory: "takes" });
    if (!this.opened) {
      this.opened = true;
      micOpened();
    }
    this.rec = rec;
    this.base = Infinity;
    this.count = 0;
    this.firstAt = null;
    rec.onAudioReady({ sampleRate: c.sampleRate, bufferLength: HOP, channelCount: 1 }, ({ buffer }) => {
      if (this.rec !== rec) return;
      const samples = buffer.getChannelData(0);
      const rate = buffer.sampleRate;
      this.count += samples.length;
      // Trôi rất nhỏ cho phép bám theo khi hai đồng hồ lệch nhau
      this.base = Math.min(this.base + 0.00002, c.currentTime - rec.inputLatency - this.count / rate);
      this.firstAt = this.base;
      const chunk = { samples, rate, end: this.base + this.count / rate };
      this.readers.forEach((f) => f(chunk));
    });
    const r = await rec.start();
    if (r.status === "error") {
      this.close();
      throw new Error(r.message);
    }
  }

  /** Dừng máy ghi hiện tại, trả về các tệp đã ghi. Micro vẫn được coi là đang mở. */
  async halt(): Promise<string[]> {
    const rec = this.rec;
    this.rec = null;
    if (!rec) return [];
    rec.clearOnAudioReady();
    const r = await rec.stop();
    return r.status === "success" ? r.paths : [];
  }

  now() {
    return audio().currentTime;
  }

  close() {
    void this.halt().catch(() => undefined);
    this.release();
  }
  release() {
    if (this.opened) micClosed();
    this.opened = false;
  }
}
