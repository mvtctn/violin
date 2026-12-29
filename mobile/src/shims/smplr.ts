import { noteToMidi } from "@/lib/music";

/** Bộ phát mẫu tối giản thay cho smplr: mỗi nốt lấy mẫu gần nhất rồi đổi cao độ, giao thẳng cho đồng hồ âm thanh. */
type StartOpts = { note: number; detune?: number; time?: number; duration?: number; velocity?: number };
const RELEASE = 0.3;

export const Scheduler = (_c: AudioContext, _o?: unknown) => null;

export class Sampler {
  private out: GainNode;
  private notes: { midi: number; buffer: AudioBuffer }[];
  readonly load = Promise.resolve(this);
  readonly output: { addInsert: (node: AudioNode) => void };

  constructor(
    private c: AudioContext,
    o: { buffers: Record<string, AudioBuffer>; destination: AudioNode; scheduler?: unknown },
  ) {
    this.notes = Object.entries(o.buffers).map(([name, buffer]) => ({ midi: noteToMidi(name), buffer }));
    this.out = c.createGain();
    this.out.connect(o.destination);
    this.output = {
      addInsert: (node) => {
        this.out.disconnect();
        this.out.connect(node);
        node.connect(o.destination);
      },
    };
  }

  start({ note, detune = 0, time, duration, velocity = 100 }: StartOpts): (t?: number) => void {
    const near = this.notes.reduce((a, b) => (Math.abs(b.midi - note) < Math.abs(a.midi - note) ? b : a));
    const t = Math.max(this.c.currentTime, time ?? 0);
    const src = this.c.createBufferSource();
    src.buffer = near.buffer;
    src.playbackRate.value = 2 ** ((note - near.midi + detune / 100) / 12);
    const g = this.c.createGain();
    const amp = (velocity / 127) ** 2;
    g.gain.setValueAtTime(amp, t);
    src.connect(g);
    g.connect(this.out);
    src.start(t);
    let ended = false;
    src.onended = () => {
      ended = true;
      g.disconnect();
    };
    const stop = (at?: number) => {
      if (ended) return;
      const s = Math.max(this.c.currentTime, at ?? 0, t);
      g.gain.cancelScheduledValues(s);
      g.gain.setTargetAtTime(0, s, RELEASE / 5);
      src.stop(s + RELEASE);
    };
    if (duration !== undefined) stop(t + duration);
    return stop;
  }

  dispose() {
    this.out.disconnect();
  }
}
