/** Bộ phát mẫu đàn, dùng chung cho web, ứng dụng và phần xuất tệp WAV. */
import { attackCut, trimmed } from "./attack";
import { CURVE_RATE, curves, type Expr } from "./expression";
import real, { REV } from "./real-samples";
import { nearestNote } from "./sample-notes";

/** Một bản thu đã giải mã. `loop` là đoạn lặp để nốt ngân bao lâu cũng được, `cents` là độ lệch cao độ của bản thu. */
export type Take = { buffer: AudioBuffer; loop?: readonly [number, number]; cents: number };
/** Bản đánh nhẹ (p) và đánh mạnh (f) của một nốt. */
export type Takes = { p: Take; f: Take };

export type RealInst = keyof typeof real;
const REAL = real as unknown as Record<RealInst, Record<string, number[]>>;

/** Các nốt có bản thu thật của một nhạc cụ. */
export const realNotes = (inst: RealInst): number[] => [...new Set(Object.keys(REAL[inst]).map((k) => parseInt(k, 10)))];

/** Gộp về mono: máy ít RAM, hoặc bản thu vốn hai bên giống nhau. */
export function sidesOf(raw: AudioBuffer, mono: boolean): Float32Array[] {
  const sides = Array.from({ length: raw.numberOfChannels }, (_, i) => raw.getChannelData(i));
  if (sides.length !== 2) return sides;
  const [l, r] = sides;
  if (!mono) for (let i = 0; i < l.length; i += 7) if (Math.abs(l[i] - r[i]) > 0.002) return sides;
  return [l.map((v, i) => (v + r[i]) / 2)];
}

export function bufferOf(c: BaseAudioContext, chans: Float32Array[], rate: number): AudioBuffer {
  const buf = c.createBuffer(chans.length, chans[0].length, rate);
  chans.forEach((x, i) => buf.copyToChannel(x as Float32Array<ArrayBuffer>, i));
  return buf;
}

/** Bản thu một lớp (đàn harpsichord): cắt phần vào tiếng chậm, dùng chung cho mọi lực đánh. */
export async function decodeSingle(c: BaseAudioContext, bytes: ArrayBuffer, mono: boolean): Promise<Takes> {
  const raw = await c.decodeAudioData(bytes);
  const sides = sidesOf(raw, mono);
  const cut = attackCut(sides[0], raw.sampleRate);
  const take: Take = { buffer: bufferOf(c, sides.map((x) => trimmed(x, raw.sampleRate, cut)), raw.sampleRate), cents: 0 };
  return { p: take, f: take };
}

async function loadTake(c: BaseAudioContext, inst: RealInst, midi: number, layer: "p" | "f", mono: boolean): Promise<Take> {
  if (!REAL[inst][`${midi}${layer}`]) throw new Error(`Không có bản thu ${inst} ${midi}${layer}`);
  const url = `/samples/real/${inst}/${midi}${layer}.mp3?v=${REV}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Không tải được ${url}`);
  const raw = await c.decodeAudioData(await res.arrayBuffer());
  const sides = sidesOf(raw, mono);
  // Có bộ giải mã chừa khoảng lặng đầu tệp MP3 (tới 50 ms), có bộ thì không
  const max = Math.round(raw.sampleRate * 0.06);
  let lead = 0;
  while (lead < max && Math.abs(sides[0][lead]) < 0.0005) lead++;
  const [cents, start, end] = REAL[inst][`${midi}${layer}`];
  const len = raw.length / raw.sampleRate - lead / raw.sampleRate;
  return { buffer: bufferOf(c, sides.map((x) => x.subarray(lead)), raw.sampleRate), cents, loop: end && end < len ? [start, end] : undefined };
}

/** Tải và giải mã một nốt thu thật. Thiếu một lớp thì dùng lớp kia cho cả hai. */
export async function loadReal(c: BaseAudioContext, inst: RealInst, midi: number, mono: boolean): Promise<Takes> {
  const [p, f] = await Promise.allSettled([loadTake(c, inst, midi, "p", mono), loadTake(c, inst, midi, "f", mono)]);
  const any = f.status === "fulfilled" ? f.value : p.status === "fulfilled" ? p.value : null;
  if (!any) throw (f as PromiseRejectedResult).reason;
  return { p: p.status === "fulfilled" ? p.value : any, f: f.status === "fulfilled" ? f.value : any };
}

/** Từ lực này trở lên thì dùng bản đánh mạnh. Đàn dây kéo mạnh nghe gắt nên chỉ dùng ở chỗ cao trào. */
const LOUD = 72;
const LOUD_BOWED = 96;
/** Nốt kéo vĩ dài hơn ngần này (giây) thì nở ra rồi thu lại như người kéo thật. */
const SWELL = 1.4;

/** Vĩ vào dây êm trong khoảng này (giây). */
const BOW_IN = 0.045;
/** Nốt liền hơi: tiếng mới lẫn dần vào tiếng cũ. */
const SLUR_IN = 0.045;
/** Lúc vào nốt thì vùng cao chỉ mở ngần này so với giữa nốt. */
const DULL_IN = 0.6;

/** Rời nốt: nối sang nốt sau trên cùng vĩ, ngắt nhẹ trước nốt lặp lại, hoặc thả hơi cuối câu. Không ghi thì đổi vĩ liền tiếng. */
export type NoteEnd = "slur" | "gap" | "breath";
/** [phần độ dài giữ lại, giây lấn sang nốt sau (âm là nhả sớm), độ nhanh khi tắt] */
const ENDS: Record<NoteEnd | "bow", readonly [number, number, number]> = {
  // Tiếng cũ nhường đúng lúc tiếng mới dâng lên: hai nốt kề nhau chồng lên nhau thì họa âm cọ vào nhau, nghe rè
  bow: [1, -0.02, 0.018],
  slur: [1, 0.01, 0.025],
  gap: [0.97, 0, 0.09],
  breath: [0.96, 0, 0.14],
};

export type NoteOpts = { note: number; detune?: number; time: number; duration: number; velocity: number; /** Nối liền từ nốt trước */ slur?: boolean; end?: NoteEnd; /** Cách diễn tấu */ x?: Expr };

/** Nốt gảy ngân ít nhất ngần này (giây), dù trên bản nhạc nó ngắn hơn. */
const RING = 0.55;
/** Cân độ to của từng kỹ thuật với tiếng kéo vĩ. */
const LEVEL = { arco: 1, pizz: 0.88, spic: 0.8, trem: 0.7 } as const;

export class Bank {
  private c: BaseAudioContext;
  private dest: AudioNode;
  private bowed: boolean;
  /** Tiếng ngắn (gảy, nảy vĩ): p và f là hai lượt thu, chơi xen kẽ. */
  private short: boolean;
  private turn = 0;
  /** Có thể nạp thêm nốt trong lúc đang phát. */
  readonly notes: Map<number, Takes>;

  constructor(c: BaseAudioContext, dest: AudioNode, bowed: boolean, notes: Map<number, Takes> = new Map(), short = false) {
    this.c = c;
    this.dest = dest;
    this.bowed = bowed;
    this.notes = notes;
    this.short = short;
  }

  /** Xếp lịch một nốt; hàm trả về dùng để dừng sớm. */
  start({ note, detune = 0, time, duration, velocity, slur = false, end, x }: NoteOpts): (t?: number) => void {
    const near = nearestNote([...this.notes.keys()], note);
    if (near === null) return () => undefined;
    const take = this.notes.get(near)![(this.short ? this.turn++ % 2 : velocity >= (this.bowed ? LOUD_BOWED : LOUD)) ? "f" : "p"];
    const { c } = this;
    const t = Math.max(c.currentTime, time);
    const src = c.createBufferSource();
    src.buffer = take.buffer;
    const rate = 2 ** ((note - near + (detune - take.cents) / 100) / 12);
    // Đuôi nốt còn ngân sau khi nhả vĩ, nên đường cao độ phải dài hơn nốt
    const bend = this.bowed && x ? curves(x, duration, 1.2, rate, slur) : null;
    // Đặt cả giá trị lẫn đường cong cùng một lúc thì trình duyệt báo lỗi chồng lịch
    if (bend) src.playbackRate.setValueCurveAtTime(bend.rate, t, (bend.rate.length - 1) / CURVE_RATE);
    else src.playbackRate.value = rate;
    if (take.loop) {
      src.loop = true;
      [src.loopStart, src.loopEnd] = take.loop;
    }
    const g = c.createGain();
    const amp = (velocity / 127) ** 1.7 * (x?.mute ? 0.8 : 1) * (x?.harm ? 0.85 : 1) * LEVEL[x?.art ?? "arco"];
    if (this.bowed) {
      const rise = Math.min(slur ? SLUR_IN : BOW_IN, duration / 3);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp, t + rise);
    } else g.gain.setValueAtTime(amp, t);
    const chain: AudioNode[] = [src];
    if (this.bowed) {
      // Kéo nhẹ thì tiếng tối hơn, kéo mạnh thì sáng hơn; càng lên cao càng cắt bớt họa âm vì tai nghe rất gắt ở 2-5 kHz
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.Q.value = 0.5;
      const lpOpen = Math.max(2400, 2000 * 2 ** (velocity / 48 - (0.35 * Math.max(0, note - 67)) / 12));
      // Vĩ vừa chạm dây thì nhiều tiếng cọ: vào tiếng tối rồi sáng dần
      lp.frequency.setValueAtTime(lpOpen * DULL_IN, t);
      lp.frequency.setTargetAtTime(lpOpen, t + 0.03, 0.05);
      chain.push(lp);
      if (duration > SWELL) {
        const sw = c.createGain();
        sw.gain.setValueAtTime(0.9, t);
        sw.gain.linearRampToValueAtTime(1.03, t + duration * 0.4);
        sw.gain.linearRampToValueAtTime(0.88, t + duration);
        chain.push(sw);
      }
    }
    if (bend?.gain) {
      const wave = c.createGain();
      wave.gain.setValueCurveAtTime(bend.gain, t, (bend.gain.length - 1) / CURVE_RATE);
      chain.push(wave);
    }
    // Bồi âm gần như chỉ còn âm gốc; miếng hãm chặn bớt rung của ngựa đàn nên tiếng mờ và ấm
    const dull = x?.harm ? 440 * 2 ** ((note - 69) / 12) * 1.6 : x?.mute ? 1900 : 0;
    if (dull) {
      const cut = c.createBiquadFilter();
      cut.type = "lowpass";
      cut.Q.value = 0;
      cut.frequency.value = dull;
      chain.push(cut);
    }
    chain.push(g);
    chain.reduce((a, b) => (a.connect(b), b));
    g.connect(this.dest);
    // Phát từ đoạn tiếng đã ổn định: đầu bản thu có tiếng vĩ bắt dây và quãng chói vọt lên, nghe như bị vặn
    if (this.bowed && take.loop) src.start(t, take.loop[0]);
    else src.start(t);
    let ended = false;
    src.onended = () => {
      ended = true;
      g.disconnect();
    };
    // Tắt dần đủ dài: ngắt gấp nghe như tiếng bật
    const [keep, over, fade] = ENDS[end ?? "bow"];
    const tau = this.bowed ? fade : 0.1;
    const stop = (at?: number) => {
      if (ended) return;
      const s = Math.max(c.currentTime, at ?? 0, t);
      g.gain.cancelScheduledValues(s);
      g.gain.setTargetAtTime(0, s, tau);
      // Không khép vùng cao lúc nhả: màu tiếng đổi nhanh ở cuối nốt nghe như bị vặn
      src.stop(s + tau * 8);
    };
    if (this.short) stop(t + Math.max(RING, duration));
    else stop(t + (this.bowed ? duration * keep + (duration > 0.2 ? over : 0) : duration));
    return stop;
  }
}
