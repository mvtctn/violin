"use client";
/**
 * Bộ tổng hợp âm thanh Web Audio sạch, ấm và nhẹ CPU cho hòa tấu 4 bè:
 * - Cộng hưởng thân đàn gỗ (Helmholtz A0, B1, Bridge Hill) gắn trên bus nhạc cụ (không tạo lặp mỗi nốt)
 * - Lõi triangle + 2 sawtooth nhẹ, vibrato tự nhiên, hỗ trợ staccato, pizzicato, tremolo, trill, harmonic
 * - Piano & Harpsichord sạch tiếng, không vỡ/rè khi đánh hợp âm dày
 * - Phòng hòa nhạc stereo mượt + bộ giới hạn đỉnh (brickwall limiter) chống méo tiếng tuyệt đối
 */
import { chordMidis, midiToFreq, noteToMidi, parseSeq } from "@/lib/music";
import { Bank, decodeSingle, loadReal, realNotes, type NoteEnd, type RealInst, type Takes } from "./bank";
import { express, getStyle, type Art, type Expr, type StringPart } from "./expression";
import { getA4 } from "./tuning";
import type { Song } from "@/content/songs";
import { keepNotes, samplesFor } from "./sample-notes";
import { Sampler, type RoomId } from "./sampler";
import { playbackSession } from "./session";

export type { RoomId };

/** Nhạc đệm và nốt mẫu theo đúng chuẩn La người học đã chọn ở máy lên dây. */
const pitchOf = (midi: number) => (midiToFreq(midi) * getA4()) / 440;
const detune = () => 1200 * Math.log2(getA4() / 440);

let ctx: AudioContext | null = null;
let master: GainNode;
let reverbIn: GainNode;
let convNode: ConvolverNode;
let sampler: Sampler | null = null;

type TechKey = `${StringPart}-${Exclude<Art, "arco">}`;
type SfKey = StringPart | TechKey | "acoustic_grand_piano" | "harpsichord";
type SfEntry = { sf: Bank; bus: GainNode; /** Nốt có trong bộ mẫu */ available: number[] };
const sfBank: Partial<Record<SfKey, SfEntry>> = {};
/** Mọi kỹ thuật của một nhạc cụ đi chung một đường ra, nên tắt bè hay chỉnh to nhỏ chỉ cần một chỗ. */
const partBus: Partial<Record<SfKey, GainNode>> = {};
/** "violin-pizz" -> "violin" */
const baseKey = (key: SfKey) => key.split("-")[0] as Exclude<SfKey, TechKey>;

export type SampleState = "idle" | "loading" | "ready" | "fallback";
/** Phòng đang nghe đã dùng đúng bản ghi độ vang thật. */
let roomReady = false;
let sampleState: SampleState = "idle";
let sampleProgress = 0;
let currentRoom: RoomId = "hall";
let currentReverbMix = 0.28;
let currentMasterVolume = 1;
const BASE_MASTER_GAIN = 0.65;
const listeners = new Set<(s: SampleState) => void>();
const progressListeners = new Set<(pct: number) => void>();

function setSampleState(s: SampleState) {
  sampleState = s;
  listeners.forEach((fn) => fn(s));
}

function setSampleProgress(pct: number) {
  sampleProgress = pct;
  progressListeners.forEach((fn) => fn(pct));
}

export function onSampleState(fn: (s: SampleState) => void) {
  fn(sampleState);
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function onSampleProgress(fn: (pct: number) => void) {
  fn(sampleProgress);
  progressListeners.add(fn);
  return () => {
    progressListeners.delete(fn);
  };
}

export function getReverbRoom(): RoomId {
  return currentRoom;
}

export function getReverbMix(): number {
  return currentReverbMix;
}

export function getMasterVolume(): number {
  return currentMasterVolume;
}

export function setMasterVolume(volume: number) {
  currentMasterVolume = Math.max(0, Math.min(1, volume));
  if (master && ctx) {
    master.gain.setTargetAtTime(BASE_MASTER_GAIN * currentMasterVolume, ctx.currentTime, 0.025);
  }
}

export function setReverbMix(amount: number) {
  currentReverbMix = Math.max(0, Math.min(1, amount));
  if (reverbIn && ctx) {
    reverbIn.gain.setTargetAtTime(currentReverbMix * 0.55, ctx.currentTime, 0.04);
  }
}

export async function setReverbRoom(room: RoomId) {
  currentRoom = room;
  roomReady = false;
  // Chưa ai bấm phát thì chỉ ghi nhớ: iOS khóa AudioContext tạo ra trước lần chạm đầu tiên
  if (!ctx) return;
  if (!sampler) sampler = new Sampler(ctx);
  const ir = await sampler.loadIR(room);
  if (ir && room === currentRoom) {
    convNode.buffer = ir;
    roomReady = true;
  }
}

type Pack = Map<number, string>;
const packs: Partial<Record<SfKey, Promise<Pack>>> = {};

/** Safari trước 16.4 chưa có DecompressionStream: giải nén bằng fflate có sẵn trong three, chỉ tải khi cần. */
async function gunzipText(res: Response): Promise<string> {
  if (typeof DecompressionStream !== "undefined" && res.body) return new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).text();
  const [{ gunzipSync }, zipped] = await Promise.all([import("three/examples/jsm/libs/fflate.module.js"), res.arrayBuffer()]);
  return new TextDecoder().decode(gunzipSync(new Uint8Array(zipped)));
}

/** Tải bộ mẫu MIDI.js (mp3 dạng base64, nén gzip). Mới chỉ là mp3 khoảng 2 MB, nốt nào cần mới giải mã. */
function loadPack(key: SfKey): Promise<Pack> {
  const hit = packs[key];
  if (hit) return hit;
  const url = `/samples/fluidr3/${key}-mp3.js.gz`;
  const p = (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Không tải được ${url}`);
    const js = await gunzipText(res);
    const out: Pack = new Map();
    for (const [, name, b64] of js.matchAll(/"([A-G]b?-?\d)":\s*"data:audio\/mp3;base64,([^"]+)"/g)) out.set(noteToMidi(name), b64);
    if (!out.size) throw new Error(`Bộ mẫu trống ${url}`);
    return out;
  })();
  p.catch(() => delete packs[key]);
  packs[key] = p;
  return p;
}

/** Điện thoại, máy tính bảng ít RAM: mẫu stereo gộp về mono và giữ ít nốt hơn. */
const smallDevice = () => window.matchMedia("(pointer: coarse)").matches;

function bytesOf(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/** Nhạc cụ có bản thu thật; harpsichord vẫn dùng bộ FluidR3. */
const realKey = (key: SfKey): RealInst | undefined => (key === "harpsichord" ? undefined : key === "acoustic_grand_piano" ? "piano" : key);

/** Các nốt có mẫu của một nhạc cụ và cách nạp từng nốt. */
async function noteSource(c: AudioContext, key: SfKey): Promise<{ available: number[]; load: (midi: number) => Promise<Takes> }> {
  const inst = realKey(key);
  const mono = smallDevice();
  if (inst) return { available: realNotes(inst), load: (m) => loadReal(c, inst, m, mono) };
  const pack = await loadPack(key);
  return { available: [...pack.keys()], load: (m) => decodeSingle(c, bytesOf(pack.get(m)!), mono) };
}

/** Lệch giữa đồng hồ âm thanh và đồng hồ máy. */
let clockOffset = NaN;
/** Đồng hồ âm thanh chỉ nhảy theo từng bộ đệm (tới hơn 20 ms): chạy theo đồng hồ máy cho con trỏ đi đều, lệch nhiều thì bám lại ngay. */
function smoothNow(c: AudioContext): number {
  const wall = performance.now() / 1000;
  const off = c.currentTime - wall;
  clockOffset = Math.abs(off - clockOffset) <= 0.04 ? clockOffset + (off - clockOffset) * 0.05 : off;
  return wall + clockOffset;
}

/** Độ trễ đầu ra + cơ sở (giây) để bù khi chấm nhịp và play-along. */
export function getAudioLatency(): number {
  if (!ctx) return 0;
  const outLat = (ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0;
  const baseLat = ctx.baseLatency ?? 0;
  return Math.max(0, outLat + baseLat);
}

/** Tần số cắt vùng cao (Hz), mức giảm quanh 2,8 kHz (dB) và mức hạ cả vùng trên 2 kHz (dB). */
type Tone = readonly [cut: number, tame: number, shelf?: number];
/** Tiếng tổng hợp và bộ mẫu cũ hơi chói nên phải làm mượt nhiều. */
const SOFT: Tone = [6800, -3];

/** `gain` cân độ to các bè; `boost` đưa mức thu của từng bộ mẫu về cùng cỡ; `tone` = [tần số cắt cao, dB giảm ở vùng chói]. */
const SF_SPECS: Record<Exclude<SfKey, TechKey>, { pan: number; gain: number; reverb: number; boost: number; tone: Tone }> = {
  // Vang nhiều thì nốt trước ngân dưới nốt sau, hai nốt kề nhau cọ vào nhau
  violin: { pan: -0.25, gain: 0.85, reverb: 0.8, boost: 1.1, tone: [5600, -3, -5] },
  acoustic_grand_piano: { pan: 0, gain: 0.72, reverb: 0.75, boost: 0.6, tone: [15000, 0] },
  viola: { pan: 0.12, gain: 0.55, reverb: 0.9, boost: 1, tone: [7000, -2, -2] },
  cello: { pan: 0.3, gain: 0.78, reverb: 0.85, boost: 1.05, tone: [7500, -1] },
  harpsichord: { pan: 0, gain: 0.65, reverb: 0.7, boost: 4.2, tone: [4500, -4, -5] },
};

/** Các nốt (midi) cần có mẫu thật, theo nhạc cụ. */
export type SampleNeeds = Partial<Record<SfKey, number[]>>;

const pianoKey = (song: Song): SfKey => (song.piano === "harpsichord" ? "harpsichord" : "acoustic_grand_piano");

/** Những nốt mà một bài dùng tới. */
export function songNeeds(song: Song, tl = buildTimeline(song, song.bpm, 0)): SampleNeeds {
  express(tl, song, getStyle());
  const midis = (part: { midi: number }[]) => [...new Set(part.map((n) => n.midi))];
  const needs: SampleNeeds = { violin: midis(tl.violin), viola: midis(tl.viola), cello: midis(tl.cello), [pianoKey(song)]: midis(tl.piano) };
  for (const part of ["violin", "viola", "cello"] as const) {
    for (const art of ["pizz", "spic", "trem"] as const) {
      const used = midis(tl[part].filter((n) => n.x?.art === art));
      if (used.length) needs[`${part}-${art}`] = used;
    }
  }
  return needs;
}

/** Nhạc cụ này đã có đủ mẫu cho các nốt trong `midis` chưa. */
function covers(e: SfEntry | undefined, midis: number[] = []): boolean {
  return !!e && samplesFor(e.available, midis).every((n) => e.sf.notes.has(n));
}

const sfQueue: Partial<Record<SfKey, Promise<unknown>>> = {};

/** Giải mã thêm các nốt còn thiếu của một nhạc cụ. Các lượt nạp cùng nhạc cụ chạy lần lượt. */
function ensureNotes(c: AudioContext, key: SfKey, midis: number[]): Promise<void> {
  const run = async () => {
    const old = sfBank[key];
    if (covers(old, midis)) return;
    const { available, load } = await noteSource(c, key);
    const need = samplesFor(available, midis);
    const notes = new Map<number, Takes>();
    // Bộ thu thật có hai bản cho mỗi nốt nên giữ ít nốt hơn
    const limit = smallDevice() ? (realKey(key) ? 16 : 30) : 88;
    for (const n of keepNotes([...(old?.sf.notes.keys() ?? [])], need, limit)) {
      const hit = old?.sf.notes.get(n);
      if (hit) notes.set(n, hit);
    }
    const missing = need.filter((n) => !notes.has(n));
    // Từng nhóm nhỏ để màn hình vẫn phản hồi trong lúc giải mã
    for (let i = 0; i < missing.length; i += 6) {
      await Promise.all(
        missing.slice(i, i + 6).map(async (n) => {
          try {
            notes.set(n, await load(n));
          } catch {
            /* nốt hỏng: nốt gần nhất thay thế */
          }
        }),
      );
    }
    if (!notes.size) throw new Error(`Không giải mã được ${key}`);
    const spec = SF_SPECS[baseKey(key)];
    const bus = (partBus[baseKey(key)] ??= makeBus(spec.gain, spec.pan, undefined, spec.reverb, spec.tone));
    const boost = c.createGain();
    boost.gain.value = spec.boost;
    boost.connect(bus);
    // Bỏ nốt hỏng khỏi danh sách để không giải mã lại mãi
    const short = key.endsWith("-pizz") || key.endsWith("-spic");
    const next: SfEntry = { sf: new Bank(c, boost, !!realKey(key) && !short && key !== "acoustic_grand_piano", notes, short), bus, available: available.filter((n) => notes.has(n) || !need.includes(n)) };
    // Bài đang phát giữ sẵn mục này, nên đổi ruột chứ không thay mục mới; tiếng đang ngân vẫn ngân hết
    if (old) Object.assign(old, next);
    else sfBank[key] = next;
  };
  const next = (sfQueue[key] ?? Promise.resolve()).catch(() => undefined).then(run);
  sfQueue[key] = next;
  return next;
}

let loadTurn = 0;

/** Nạp tiếng gõ nhịp, phòng vang và mẫu đàn cho các nốt sắp chơi; lỗi hoặc mất mạng thì dùng tiếng tổng hợp. */
export function preloadSamples(needs: SampleNeeds = {}): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const c = audio();
  const bank = (sampler ??= new Sampler(c));
  const base = Promise.all([bank.loadInstrument("woodblock"), roomReady ? null : setReverbRoom(currentRoom)]).then(() => undefined);
  const keys = Object.keys(needs) as SfKey[];
  if (!keys.length) return base;
  if (keys.every((k) => covers(sfBank[k], needs[k]))) {
    loadTurn++;
    setSampleProgress(100);
    setSampleState("ready");
    return base;
  }

  const turn = ++loadTurn;
  setSampleState("loading");
  setSampleProgress(0);
  let done = 0;
  return Promise.all(
    keys.map((k) =>
      ensureNotes(c, k, needs[k] ?? []).then(
        () => true,
        () => false,
      ).then((ok) => {
        done++;
        // Người dùng đã chuyển bài thì tiến độ thuộc về lượt mới
        if (turn === loadTurn) setSampleProgress(Math.round((done / keys.length) * 100));
        return ok;
      }),
    ),
  ).then((ok) => {
    if (turn === loadTurn) setSampleState(ok.some(Boolean) ? "ready" : "fallback");
  });
}

/** Tạo Impulse Response phòng hòa nhạc stereo mượt, không có gai xung gây rè. */
function concertHallIR(c: AudioContext, seconds = 1.6, decay = 3.2) {
  const sr = c.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = c.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      const w = (Math.random() * 2 - 1) * env * 0.35;
      lp = lp * 0.72 + w * 0.28;
      d[i] = lp;
    }
  }
  return buf;
}

export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = BASE_MASTER_GAIN * currentMasterVolume;

    // Bỏ tiếng ù dưới 40 Hz; phần làm mượt vùng cao nằm ở bus từng nhạc cụ (xem `Tone`)
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 40;

    // Bộ nén nhẹ + limiter mềm bảo vệ loa điện thoại
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 20;
    comp.ratio.value = 3;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 6;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.1;

    master.connect(hp).connect(comp).connect(limiter).connect(ctx.destination);

    convNode = ctx.createConvolver();
    convNode.buffer = concertHallIR(ctx, 1.4, 3.4);
    reverbIn = ctx.createGain();
    reverbIn.gain.value = currentReverbMix * 0.55;
    reverbIn.connect(convNode).connect(master);

    if (!sampler) sampler = new Sampler(ctx);

    // Có cuộc gọi, khóa màn hình hay chuyển app thì iOS ngắt âm thanh; quay lại phải tự nối lại.
    // iOS chỉ cho mở tiếng khi nhấc tay (touchend/click), không phải lúc vừa chạm (touchstart).
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") wakeAudio();
    });
    ctx.addEventListener("statechange", () => {
      if (document.visibilityState === "visible") resumeIfNeeded();
    });
    window.addEventListener("pageshow", wakeAudio);
    for (const ev of ["touchend", "click", "keydown"]) window.addEventListener(ev, resumeIfNeeded, { passive: true, capture: true });
  }
  playbackSession();
  resumeIfNeeded();
  return ctx;
}

function resumeIfNeeded() {
  if (ctx && ctx.state !== "running" && ctx.state !== "closed") void ctx.resume().catch(() => undefined);
}

/** Safari có lúc báo "running" nhưng đồng hồ âm thanh đứng im sau khi bị ngắt: tắt rồi bật lại mới chạy tiếp. */
function wakeAudio() {
  resumeIfNeeded();
  const c = ctx;
  if (!c) return;
  const at = c.currentTime;
  setTimeout(() => {
    if (document.visibilityState !== "visible" || c.state !== "running" || c.currentTime !== at) return;
    void c.suspend().then(() => c.resume()).catch(() => undefined);
  }, 400);
}

function peak(c: AudioContext, f: number, gain: number, q = 1.3) {
  const p = c.createBiquadFilter();
  p.type = "peaking";
  p.frequency.value = f;
  p.gain.value = gain;
  p.Q.value = q;
  return p;
}

type StringKind = "violin" | "viola" | "cello";

function attachStringFormants(c: AudioContext, input: AudioNode, kind: StringKind, dest: AudioNode) {
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = kind === "cello" ? 50 : kind === "viola" ? 120 : 180;

  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = kind === "cello" ? 2200 : kind === "viola" ? 3400 : 4400;
  lp.Q.value = 0.55;

  // EQ cân bằng ±3 dB, không cộng hưởng quá mức gây quá tải
  const eq =
    kind === "cello"
      ? [peak(c, 180, 3, 1.8), peak(c, 520, -3, 1.2), peak(c, 980, 2.5, 1.4)]
      : kind === "viola"
        ? [peak(c, 240, 2.5, 1.8), peak(c, 800, -3, 1.3), peak(c, 1700, 2.5, 1.4)]
        : [peak(c, 290, 3, 2.0), peak(c, 850, -3.5, 1.3), peak(c, 2400, 3, 1.5)];

  const chain: AudioNode[] = [hp, ...eq, lp];
  chain.reduce<AudioNode>((a, b) => (a.connect(b), b), input);
  chain[chain.length - 1].connect(dest);
}

/** Bus đầu ra có gửi sang reverb phòng hòa nhạc riêng từng nhạc cụ, hỗ trợ pan stereo và EQ thân đàn dùng chung. */
export function makeBus(gain = 1, pan = 0, stringKind?: StringKind, reverbSend = 1, [cut, tame, shelf = 0]: Tone = SOFT): GainNode {
  const c = audio();
  const g = c.createGain();
  g.gain.value = gain;

  const out = c.createBiquadFilter();
  out.type = "lowpass";
  out.frequency.value = cut;
  out.Q.value = 0.5;
  const mid = peak(c, 2800, tame, 1.1);
  if (shelf) {
    const high = c.createBiquadFilter();
    high.type = "highshelf";
    high.frequency.value = 2000;
    high.gain.value = shelf;
    mid.connect(high).connect(out);
  } else mid.connect(out);
  if (stringKind) attachStringFormants(c, g, stringKind, mid);
  else g.connect(mid);

  const revSend = c.createGain();
  revSend.gain.value = reverbSend;

  if (pan !== 0 && typeof c.createStereoPanner === "function") {
    const p = c.createStereoPanner();
    p.pan.value = pan;
    out.connect(p);
    p.connect(master);
    p.connect(revSend).connect(reverbIn);
  } else {
    out.connect(master);
    out.connect(revSend).connect(reverbIn);
  }
  return g;
}

type Tracked = { stop: (t?: number) => void };
export type VoiceOpts = {
  vibrato?: number;
  staccato?: boolean;
  pizzicato?: boolean;
  tremolo?: boolean;
  trill?: boolean;
  harmonic?: boolean;
  gain?: number;
  track?: Tracked[];
};

/** Nhạc cụ dây kéo vĩ (violin / viola / cello): lõi triangle + 2 sawtooth nhẹ + vibrato. */
function bowed(kind: StringKind, dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  if (o.pizzicato) {
    pluckedString(kind, dest, freq, t, o);
    return;
  }
  if (o.harmonic) {
    harmonicTone(dest, freq, t, dur, o);
    return;
  }
  if (o.tremolo && dur > 0.18) {
    const step = 0.09;
    for (let off = 0; off < dur - 0.02; off += step) {
      const slice = Math.min(step * 0.9, dur - off);
      bowed(kind, dest, freq, t + off, slice, { ...o, tremolo: false, staccato: true, gain: (o.gain ?? 1) * (off === 0 ? 1 : 0.85) });
    }
    return;
  }
  if (o.trill && dur > 0.18) {
    const step = 0.095;
    const upper = freq * Math.pow(2, 2 / 12);
    let k = 0;
    for (let off = 0; off < dur - 0.02; off += step) {
      const slice = Math.min(step * 0.95, dur - off);
      bowed(kind, dest, k % 2 === 0 ? freq : upper, t + off, slice, { ...o, trill: false, vibrato: 0, gain: (o.gain ?? 1) * 0.9 });
      k++;
    }
    return;
  }

  const len = o.staccato ? Math.min(dur * 0.42, 0.2) : dur;
  const atk = o.staccato ? 0.015 : kind === "cello" ? 0.08 : kind === "viola" ? 0.065 : 0.05;
  const rel = o.staccato ? 0.05 : 0.14;
  const out = c.createGain();
  const baseAmp = kind === "cello" ? 0.15 : kind === "viola" ? 0.095 : 0.135;
  const amp = (o.gain ?? 1) * baseAmp;

  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + atk);
  out.gain.setTargetAtTime(amp * 0.86, t + atk, 0.2);
  out.gain.setValueAtTime(amp * 0.84, t + Math.max(atk, len - 0.01));
  out.gain.linearRampToValueAtTime(0, t + len + rel);
  out.connect(dest);

  const vibDepth = o.vibrato ?? (dur > 0.55 && !o.staccato ? 0.0036 : 0.0006);
  const end = t + len + rel + 0.05;

  let lfoGain: GainNode | null = null;
  if (vibDepth > 0) {
    const lfo = c.createOscillator();
    lfo.frequency.value = kind === "cello" ? 4.9 : kind === "viola" ? 5.3 : 5.7;
    lfoGain = c.createGain();
    lfoGain.gain.setValueAtTime(0, t);
    lfoGain.gain.linearRampToValueAtTime(freq * vibDepth, t + Math.min(0.3, len * 0.55));
    lfo.connect(lfoGain);
    lfo.start(t);
    lfo.stop(end);
    o.track?.push(lfo);
  }

  // Lõi cơ bản ấm (triangle)
  const core = c.createOscillator();
  core.type = "triangle";
  core.frequency.setValueAtTime(freq, t);
  if (lfoGain) lfoGain.connect(core.frequency);
  const coreG = c.createGain();
  coreG.gain.value = 0.42;
  core.connect(coreG).connect(out);
  core.start(t);
  core.stop(end);
  o.track?.push(core);

  // 2 sóng răng cưa lệch nhẹ tạo độ dày
  for (const det of [-3, 4]) {
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.value = det;
    if (lfoGain) lfoGain.connect(osc.frequency);
    const g = c.createGain();
    g.gain.value = 0.29;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  }
}

/** Pizzicato: gẩy dây đàn gọn và ấm. */
function pluckedString(kind: StringKind, dest: AudioNode, freq: number, t: number, o: VoiceOpts = {}) {
  const c = audio();
  const out = c.createGain();
  const amp = (o.gain ?? 1) * (kind === "cello" ? 0.2 : 0.16);
  const decay = kind === "cello" ? 0.5 : 0.35;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0008, t + decay);
  out.connect(dest);

  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = freq;
  const osc2 = c.createOscillator();
  osc2.type = "sawtooth";
  osc2.frequency.value = freq;
  const g2 = c.createGain();
  g2.gain.value = 0.25;
  osc.connect(out);
  osc2.connect(g2).connect(out);
  osc.start(t);
  osc2.start(t);
  osc.stop(t + decay + 0.05);
  osc2.stop(t + decay + 0.05);
  o.track?.push(osc, osc2);
}

/** Bồi âm (Harmonic / Flageolet): âm thanh trong suốt như tiếng sáo. */
function harmonicTone(dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const out = c.createGain();
  const amp = (o.gain ?? 1) * 0.14;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.07);
  out.gain.setValueAtTime(amp * 0.88, t + Math.max(0.08, dur - 0.02));
  out.gain.linearRampToValueAtTime(0, t + dur + 0.16);
  out.connect(dest);

  const end = t + dur + 0.2;
  for (const [mult, lv] of [
    [1, 0.85],
    [2, 0.15],
  ] as const) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq * mult;
    const g = c.createGain();
    g.gain.value = lv;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  }
}

export const violin = (dest: AudioNode, freq: number, t: number, dur: number, o?: VoiceOpts) => bowed("violin", dest, freq, t, dur, o);
export const viola = (dest: AudioNode, freq: number, t: number, dur: number, o?: VoiceOpts) => bowed("viola", dest, freq, t, dur, o);
export const cello = (dest: AudioNode, freq: number, t: number, dur: number, o?: VoiceOpts) => bowed("cello", dest, freq, t, dur, o);

/** Piano: 5 họa âm sine tắt dần tự nhiên, gain cân bằng để không vỡ khi đánh hợp âm. */
export function piano(dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const amps = [1, 0.42, 0.2, 0.1, 0.05];
  const out = c.createGain();
  const amp = (o.gain ?? 1) * 0.068;
  const decay = Math.max(0.5, 2.1 - Math.log2(freq / 130) * 0.45);
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.006);
  out.gain.setTargetAtTime(0, t + 0.006, decay / 2.8);
  out.gain.setTargetAtTime(0, t + dur, 0.08);
  out.connect(dest);

  const end = t + dur + 0.55;
  amps.forEach((a, i) => {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq * (i + 1) * (1 + 0.0003 * i * i);
    const g = c.createGain();
    g.gain.setValueAtTime(a, t);
    g.gain.setTargetAtTime(0, t, decay / (2 + i * 1.4));
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  });
}

/** Harpsichord (Clavecin Baroque): gẩy dây sáng nhẹ, không tạo nhiều filter node trên từng nốt. */
export function harpsichord(dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const out = c.createGain();
  const amp = (o.gain ?? 1) * 0.055;
  const decay = Math.max(0.38, 1.3 - Math.log2(freq / 160) * 0.28);
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.004);
  out.gain.setTargetAtTime(0, t + 0.004, decay / 2.2);
  out.gain.setTargetAtTime(0, t + dur, 0.04);
  out.connect(dest);

  const end = t + dur + 0.35;
  for (const [mult, lv] of [
    [1, 0.65],
    [2, 0.42],
    [3, 0.22],
  ] as const) {
    const osc = c.createOscillator();
    osc.type = mult === 1 ? "triangle" : "sine";
    osc.frequency.value = freq * mult;
    const g = c.createGain();
    g.gain.value = lv;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  }
}

export function click(dest: AudioNode, t: number, accent = false, track?: Tracked[]) {
  const c = audio();
  if (sampler?.isReady("woodblock")) {
    const stop = sampler.playWoodblock(dest, accent, t);
    if (stop) {
      track?.push({ stop });
      return;
    }
  }
  // Tiếng gõ gỗ ấm áp (tránh sóng sine 1600 Hz gây chói tai lúc bắt đầu bài)
  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(accent ? 680 : 490, t);
  osc.frequency.exponentialRampToValueAtTime(accent ? 420 : 320, t + 0.035);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1500;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(accent ? 0.18 : 0.11, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
  osc.connect(lp).connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + 0.075);
  track?.push(osc);
}

/* ---------------- Dòng thời gian ---------------- */

/** `ring` = thời gian vang thật khi nốt nối (tie) sang nốt sau; `tied` = phần nối, không đánh lại. */
export type TimedNote = { t: number; dur: number; note: string; midi: number; index: number; ring?: number; tied?: boolean; /** Lực kéo 1-127 */ vel?: number; /** Kéo liền hơi từ nốt trước */ slur?: boolean; /** Cách rời nốt */ end?: NoteEnd; /** Cách diễn tấu */ x?: Expr };
export type TimedPart = { t: number; dur: number; midi: number; vel?: number; /** Cách diễn tấu, chỉ có ở bè đàn dây */ x?: Expr };
export type Timeline = {
  spb: number;
  violin: TimedNote[];
  viola: TimedPart[];
  piano: TimedPart[];
  cello: TimedPart[];
  beats: { t: number; accent: boolean }[];
  total: number;
  countIn: number;
};

/**
 * Câu cú cho bè violin.
 * Lực kéo: phách đầu nhấn nhẹ, mỗi câu to dần tới giữa rồi thu lại; chênh nhau khoảng 3 dB, nhiều hơn là nghe giật.
 * Chuyển nốt: phách mạnh thì đổi vĩ, các nốt sau trong cùng vĩ thì nối liền; nốt lặp lại thì ngắt nhẹ cho rõ; hết câu thì thả hơi.
 */
function shapeViolin(all: TimedNote[], offset: number, spb: number, beatsPerBar: number) {
  const notes = all.filter((n) => !n.tied);
  const bar = beatsPerBar * spb;
  const strong = beatsPerBar % 2 === 0 ? 2 : beatsPerBar;
  const endOf = (n: TimedNote) => n.t + (n.ring ?? n.dur);
  let from = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const next = notes[i + 1];
    const span = endOf(n) - notes[from].t;
    // Hết câu: có dấu lặng, hoặc nốt ngân sau ít nhất hai ô nhịp, hoặc câu đã dài bốn ô nhịp
    if (next && next.t - endOf(n) < spb * 0.25 && !((n.ring ?? n.dur) >= 2 * spb - 1e-6 && span >= 2 * bar - 1e-6) && span < 4 * bar - 1e-6) continue;
    const mean = notes.slice(from, i + 1).reduce((a, x) => a + x.midi, 0) / (i + 1 - from);
    for (let k = from; k <= i; k++) {
      const x = notes[k];
      const beat = (x.t - offset) / spb;
      const inBar = beat - Math.floor(beat / beatsPerBar + 1e-6) * beatsPerBar;
      const onBeat = Math.abs(inBar - Math.round(inBar)) < 0.02;
      const onStrong = onBeat && Math.round(inBar) % strong === 0;
      const accent = inBar < 0.02 ? 2 : onStrong ? 1 : onBeat ? 0 : -1;
      const arc = Math.sin(Math.PI * Math.min(1, (x.t - notes[from].t) / span + 0.12)) * 6 - 3;
      x.vel = Math.round(Math.max(78, Math.min(94, 86 + accent + arc + Math.max(-2, Math.min(2, (x.midi - mean) * 0.3)))));
      if (k > from) {
        const prev = notes[k - 1];
        const step = Math.abs(prev.midi - x.midi);
        const close = x.t - endOf(prev) < 0.01;
        x.slur = close && step > 0 && step <= 9 && !onStrong;
        prev.end = !close ? "breath" : x.slur ? "slur" : step === 0 ? "gap" : undefined;
      }
    }
    n.end = "breath";
    from = i + 1;
  }
}

/** Dựng dòng thời gian (giây, tính từ 0) cho giai điệu + hòa âm 4 bè (Violin, Viola, Piano/Harpsichord, Cello). */
export function buildTimeline(song: Song, bpm: number, countInBars = 1): Timeline {
  const spb = 60 / bpm;
  const B = song.beatsPerBar;
  const offset = countInBars * B * spb;
  const tl: Timeline = { spb, violin: [], viola: [], piano: [], cello: [], beats: [], total: 0, countIn: offset };
  for (let i = 0; i < countInBars * B; i++) tl.beats.push({ t: i * spb, accent: i % B === 0 });
  let idx = 0;
  const tie: { head: TimedNote | null } = { head: null };
  song.measures.forEach((m, mi) => {
    const bar0 = offset + mi * B * spb;
    for (let b = 0; b < B; b++) tl.beats.push({ t: bar0 + b * spb, accent: b === 0 });
    let beat = 0;
    for (const ev of parseSeq(m.n)) {
      if (ev.note) {
        const n: TimedNote = { t: bar0 + beat * spb, dur: ev.beats * spb, note: ev.note, midi: noteToMidi(ev.note), index: idx++ };
        if (tie.head && tie.head.midi === n.midi) {
          tie.head.ring = (tie.head.ring ?? tie.head.dur) + n.dur;
          n.tied = true;
        }
        tl.violin.push(n);
        if (!ev.tie) tie.head = null;
        else if (!n.tied) tie.head = n;
      } else tie.head = null;
      beat += ev.beats;
    }
    if (song.parts) return;
    const chords = m.c.split(/\s+/).filter(Boolean);
    const span = B / chords.length;
    chords.forEach((ch, ci) => {
      const mids = chordMidis(ch);
      if (!mids.length) return;
      const t0 = bar0 + ci * span * spb;
      const root = mids[0];
      const third = mids[1] ?? root + 4;
      const fifth = mids[2] ?? root + 7;
      if (song.cello === "root-fifth" && span >= 2) {
        tl.cello.push({ t: t0, dur: (span / 2) * spb, midi: root - 12 });
        tl.cello.push({ t: t0 + (span / 2) * spb, dur: (span / 2) * spb, midi: fifth - 12 });
      } else if (song.cello === "root" && span >= 2) {
        for (let k = 0; k < span; k += 1) tl.cello.push({ t: t0 + k * spb, dur: spb * 0.95, midi: root - 12 });
      } else {
        tl.cello.push({ t: t0, dur: span * spb, midi: root - 12 });
      }
      const vMidi = third < 55 ? third + 12 : third;
      tl.viola.push({ t: t0, dur: span * spb, midi: vMidi });
      const up = mids.map((x) => x + 12);
      if (song.piano === "block") {
        for (let k = 0; k < span; k += 2) for (const x of up) tl.piano.push({ t: t0 + k * spb, dur: Math.min(2, span - k) * spb, midi: x });
      } else if (song.piano === "waltz") {
        tl.piano.push({ t: t0, dur: spb, midi: root });
        for (let k = 1; k < span; k++) for (const x of up) tl.piano.push({ t: t0 + k * spb, dur: spb * 0.8, midi: x });
      } else {
        const pat = song.piano === "alberti" ? [up[0], up[2], up[1], up[2]] : [root, up[0], up[1], up[2]];
        for (let k = 0; k < span * 2; k++) tl.piano.push({ t: t0 + k * spb * 0.5, dur: spb * 0.6, midi: pat[k % pat.length] });
      }
    });
  });
  if (song.parts) {
    for (const key of ["viola", "piano", "cello"] as const) {
      tl[key] = song.parts[key]
        .map((p) => ({ t: offset + p.s * spb, dur: p.d * spb, midi: p.m, vel: p.v }))
        .sort((a, b) => a.t - b.t);
    }
  }
  shapeViolin(tl.violin, offset, spb, B);
  tl.total = offset + song.measures.length * B * spb;
  return tl;
}

export type Mix = { violin: boolean; viola: boolean; piano: boolean; cello: boolean; click: boolean };

/** Trễ quá ngần này (giây) thì coi như lỡ nhịp. */
const LATE = 0.12;

/** Phát hòa tấu 4 bè + metronome bằng Lookahead Scheduler (chỉ lập lịch trước ~0.35s) và SoundFont cục bộ tự host (fallback về synth). */
export class Ensemble {
  private nodes: { end: number; stop: (t?: number) => void }[] = [];
  private buses: Record<keyof Mix, GainNode> | null = null;
  private sfActive: Partial<Record<keyof Mix, SfEntry>> = {};
  private timer: number | null = null;
  private paused = false;
  private running = false;
  private pausedAtSec = 0;
  private currentSong: Song | null = null;
  private currentBpm = 90;
  private currentMix: Mix = { violin: true, viola: true, piano: true, cello: true, click: false };
  private currentCountInBars = 1;
  private currentUseSamples = true;
  startAt = 0;
  timeline: Timeline | null = null;
  /** Chỗ bắt đầu nghe của lượt phát này; trước đó (loa chưa ra tiếng) vị trí đứng yên ở đây. */
  private from = -Infinity;
  /** Độ trễ loa đã làm mượt: trình duyệt báo số nhảy vài ms mỗi lần hỏi, dùng thẳng thì con trỏ rung. */
  private lag = 0;
  /** Số giây lập lịch trước. Khi ghi âm cần dài hơn để máy bận hoặc tab bị che không làm nhạc ngắt quãng. */
  lookahead = 0.35;

  private stopActive(fadeSec = 0.03) {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    const c = ctx;
    const stopAt = c ? c.currentTime + fadeSec : undefined;
    const oldNodes = this.nodes;
    this.nodes = [];
    for (const n of oldNodes) {
      try {
        n.stop(stopAt);
      } catch {
        /* đã dừng */
      }
    }
    if (this.buses && c) {
      const oldBuses = Object.values(this.buses);
      this.buses = null;
      const now = c.currentTime;
      for (const b of oldBuses) {
        try {
          b.gain.cancelScheduledValues(now);
          b.gain.setValueAtTime(b.gain.value, now);
          b.gain.linearRampToValueAtTime(0, now + fadeSec);
        } catch {
          /* ignore */
        }
        setTimeout(() => {
          try {
            b.disconnect();
          } catch {
            /* ignore */
          }
        }, Math.ceil(fadeSec * 1000) + 120);
      }
    } else {
      this.buses = null;
    }
  }

  play(song: Song, bpm: number, mix: Mix, countInBars = 1, useSamples = true, startAtSec = 0) {
    this.stopActive(0.03);
    const c = audio();

    this.currentSong = song;
    this.currentBpm = bpm;
    this.currentMix = { ...mix };
    this.currentCountInBars = countInBars;
    this.currentUseSamples = useSamples;

    // Dựng dòng thời gian thuần âm nhạc (không cộng countIn vào vị trí nốt) để seek/duration/barAt nhất quán tuyệt đối
    const tl = buildTimeline(song, bpm, 0);
    this.timeline = tl;
    const needs = songNeeds(song, tl);
    void preloadSamples(useSamples ? needs : {}).catch(() => undefined);

    const clampedStart = Math.max(0, Math.min(tl.total, startAtSec));
    const effectiveCountIn = clampedStart === 0 ? Math.max(0, countInBars) : 0;
    const leadInSec = effectiveCountIn * song.beatsPerBar * tl.spb;

    this.paused = false;
    this.running = true;
    this.pausedAtSec = clampedStart;

    // Đặt vị trí stereo: violin -0.25, viola +0.12, piano 0, cello +0.3; mỗi nhạc cụ có send reverb riêng
    const buses = {
      violin: makeBus(mix.violin ? 0.85 : 0, -0.25, "violin", 1.0),
      viola: makeBus(mix.viola ? 0.52 : 0, 0.12, "viola", 0.9),
      piano: makeBus(mix.piano ? 0.72 : 0, 0, undefined, 0.75),
      cello: makeBus(mix.cello ? 0.78 : 0, 0.3, "cello", 0.85),
      click: makeBus(mix.click ? 0.45 : 0, 0, undefined, 0.12),
    };
    this.buses = buses;
    this.sfActive = {};

    const nowInit = c.currentTime;
    const countInOrigin = nowInit + 0.08;
    const t0 = countInOrigin + leadInSec - clampedStart;
    this.startAt = t0;
    this.from = effectiveCountIn > 0 ? -Infinity : clampedStart;
    this.lag = getAudioLatency();

    // Lập lịch tiếng click đếm nhịp (chỉ khi phát từ đầu, không phát khi tua)
    if (effectiveCountIn > 0) {
      const countInBus = makeBus(0.32, 0, undefined, 0.08);
      const countInBeats = effectiveCountIn * song.beatsPerBar;
      for (let i = 0; i < countInBeats; i++) {
        const bt = countInOrigin + i * tl.spb;
        const tracked: Tracked[] = [];
        click(countInBus, bt, i % song.beatsPerBar === 0, tracked);
        for (const tr of tracked) this.nodes.push({ end: bt + 0.35, stop: (t) => tr.stop(t) });
      }
      const ref = countInBus;
      this.nodes.push({
        end: countInOrigin + leadInSec + 0.4,
        stop: () =>
          setTimeout(() => {
            try {
              ref.disconnect();
            } catch {
              /* ignore */
            }
          }, 250),
      });
    }

    const pickSf = (mixKey: keyof Mix, sfKey: SfKey, defaultGain: number): SfEntry | null => {
      if (!useSamples) return null;
      const e = sfBank[sfKey];
      if (!e || !covers(e, needs[sfKey])) return null;
      e.bus.gain.cancelScheduledValues(c.currentTime);
      e.bus.gain.setValueAtTime(this.currentMix[mixKey] ? defaultGain : 0, c.currentTime);
      this.sfActive[mixKey] = e;
      return e;
    };

    /** Phát một nốt đàn dây bằng bộ bản thu của kỹ thuật đã chọn; bộ đó chưa tải xong thì kéo vĩ như thường. */
    const playString = (part: StringPart, arco: SfEntry, n: TimedNote | TimedPart, win: { nt: number; dur: number }, vel: number, extra: { slur?: boolean; end?: NoteEnd } = {}) => {
      const art = n.x?.art ?? "arco";
      const entry = art === "arco" ? undefined : sfBank[`${part}-${art}`];
      const ready = entry && covers(entry, [n.midi]) ? entry : null;
      const short = art === "pizz" || art === "spic";
      // Tua vào giữa nốt gảy thì tiếng gảy đã qua rồi
      if (short && ready && n.t < clampedStart) return;
      const opts = { note: n.midi, detune: detune(), time: win.nt, velocity: n.vel ?? vel, x: n.x };
      const stop = ready ? ready.sf.start({ ...opts, duration: win.dur }) : arco.sf.start({ ...opts, duration: short ? Math.min(win.dur, 0.16) : win.dur, ...extra });
      this.nodes.push({ end: win.nt + Math.max(win.dur, 0.6) + 0.8, stop: (t) => stop(t) });
    };

    const keySfName = pianoKey(song);
    const keySynth = song.piano === "harpsichord" ? harpsichord : piano;

    // Bỏ qua các sự kiện đã qua trước clampedStart
    let iBeat = 0;
    while (iBeat < tl.beats.length && tl.beats[iBeat].t < clampedStart - 0.01) iBeat++;

    // Với các nốt đã bắt đầu trước clampedStart: chỉ giữ nếu phần còn lại >= 80 ms
    const seekStartIdx = <T extends { t: number; dur: number }>(arr: T[]) => {
      let i = 0;
      while (i < arr.length && arr[i].t + arr[i].dur - clampedStart < 0.08) i++;
      return i;
    };
    let iViolin = clampedStart > 0 ? seekStartIdx(tl.violin) : 0;
    let iViola = clampedStart > 0 ? seekStartIdx(tl.viola) : 0;
    let iCello = clampedStart > 0 ? seekStartIdx(tl.cello) : 0;
    let iPiano = clampedStart > 0 ? seekStartIdx(tl.piano) : 0;

    const scheduleAhead = () => {
      if (!this.running || this.paused) return;
      const now = c.currentTime;
      // Trang bị che thì hẹn giờ chỉ chạy mỗi giây một lần, phải xếp trước nhiều hơn cho nhạc khỏi đứt
      const horizon = now + Math.max(this.lookahead, document.hidden ? 1.6 : 0);

      if (this.nodes.length > 64) {
        this.nodes = this.nodes.filter((n) => n.end > now - 0.1);
      }

      while (iBeat < tl.beats.length && t0 + tl.beats[iBeat].t <= horizon) {
        const b = tl.beats[iBeat];
        const bt = Math.max(now + 0.01, t0 + b.t);
        if (b.t >= clampedStart - 0.01 && t0 + b.t > now - LATE) {
          const tracked: Tracked[] = [];
          click(buses.click, bt, b.accent, tracked);
          for (const tr of tracked) this.nodes.push({ end: bt + 0.35, stop: (t) => tr.stop(t) });
        }
        iBeat++;
      }

      const clampNote = (t: number, dur: number, ratio = 0.97) => {
        const rawEnd = t + dur * ratio;
        if (t < clampedStart) {
          const rem = rawEnd - clampedStart;
          if (rem < 0.08) return null;
          return { nt: Math.max(now + 0.01, countInOrigin), dur: rem };
        }
        // Máy vừa khựng: nốt đã qua thì bỏ, nốt còn ngân thì vào giữa chừng, không dồn cả loạt ra loa một lúc
        if (t0 + t < now - LATE) {
          const rem = t0 + rawEnd - now;
          return rem < 0.15 ? null : { nt: now + 0.01, dur: rem };
        }
        return { nt: Math.max(now + 0.01, t0 + t), dur: Math.max(0.05, dur * ratio) };
      };

      const sfViolin = this.sfActive.violin ?? pickSf("violin", "violin", 0.85);
      while (iViolin < tl.violin.length && t0 + tl.violin[iViolin].t <= horizon) {
        const n = tl.violin[iViolin];
        const win = n.tied ? null : clampNote(n.t, n.ring ?? n.dur, 1);
        if (win) {
          if (sfViolin) {
            playString("violin", sfViolin, n, win, 88, { slur: n.slur && n.t >= clampedStart, end: n.end });
          } else {
            const tracked: Tracked[] = [];
            violin(buses.violin, pitchOf(n.midi), win.nt, win.dur, { track: tracked });
            for (const tr of tracked) this.nodes.push({ end: win.nt + win.dur + 0.25, stop: (t) => tr.stop(t) });
          }
        }
        iViolin++;
      }

      const sfViola = this.sfActive.viola ?? pickSf("viola", "viola", 0.55);
      while (iViola < tl.viola.length && t0 + tl.viola[iViola].t <= horizon) {
        const n = tl.viola[iViola];
        const win = clampNote(n.t, n.dur, 0.96);
        if (win) {
          if (sfViola) {
            playString("viola", sfViola, n, win, 65);
          } else {
            const tracked: Tracked[] = [];
            viola(buses.viola, pitchOf(n.midi), win.nt, win.dur, { track: tracked, gain: 0.68 });
            for (const tr of tracked) this.nodes.push({ end: win.nt + win.dur + 0.25, stop: (t) => tr.stop(t) });
          }
        }
        iViola++;
      }

      const sfCello = this.sfActive.cello ?? pickSf("cello", "cello", 0.78);
      while (iCello < tl.cello.length && t0 + tl.cello[iCello].t <= horizon) {
        const n = tl.cello[iCello];
        const win = clampNote(n.t, n.dur, 0.95);
        if (win) {
          if (sfCello) {
            playString("cello", sfCello, n, win, 78);
          } else {
            const tracked: Tracked[] = [];
            cello(buses.cello, pitchOf(n.midi), win.nt, win.dur, { track: tracked, gain: 0.8 });
            for (const tr of tracked) this.nodes.push({ end: win.nt + win.dur + 0.25, stop: (t) => tr.stop(t) });
          }
        }
        iCello++;
      }

      const sfKeys = this.sfActive.piano ?? pickSf("piano", keySfName, song.piano === "harpsichord" ? 0.62 : 0.72);
      while (iPiano < tl.piano.length && t0 + tl.piano[iPiano].t <= horizon) {
        const n = tl.piano[iPiano];
        const win = clampNote(n.t, n.dur, 1.0);
        if (win) {
          if (sfKeys) {
            const stop = sfKeys.sf.start({ note: n.midi, detune: detune(), time: win.nt, duration: win.dur, velocity: n.vel ?? 70 });
            this.nodes.push({ end: win.nt + win.dur + 0.8, stop: (t) => stop(t) });
          } else {
            const tracked: Tracked[] = [];
            keySynth(buses.piano, pitchOf(n.midi), win.nt, win.dur, { track: tracked, gain: 0.7 });
            for (const tr of tracked) this.nodes.push({ end: win.nt + win.dur + 0.6, stop: (t) => tr.stop(t) });
          }
        }
        iPiano++;
      }

      if (
        iBeat >= tl.beats.length &&
        iViolin >= tl.violin.length &&
        iViola >= tl.viola.length &&
        iCello >= tl.cello.length &&
        iPiano >= tl.piano.length &&
        this.timer !== null
      ) {
        window.clearInterval(this.timer);
        this.timer = null;
      }
    };

    scheduleAhead();
    this.timer = window.setInterval(scheduleAhead, 50);
    return tl;
  }

  pause() {
    if (!this.running || this.paused) return;
    this.pausedAtSec = Math.max(0, Math.min(this.duration(), this.elapsed()));
    this.paused = true;
    this.stopActive(0.03);
  }

  resume() {
    if (!this.currentSong) return null;
    if (!this.paused && this.running) return this.timeline;
    return this.play(
      this.currentSong,
      this.currentBpm,
      this.currentMix,
      0,
      this.currentUseSamples,
      this.pausedAtSec,
    );
  }

  seek(sec: number) {
    const dur = this.duration();
    const target = Math.max(0, Math.min(dur, sec));
    this.pausedAtSec = target;
    if (this.running && !this.paused && this.currentSong) {
      return this.play(
        this.currentSong,
        this.currentBpm,
        this.currentMix,
        0,
        this.currentUseSamples,
        target,
      );
    }
    return this.timeline;
  }

  /** Đổi tempo khi đang phát hoặc tạm dừng: giữ đúng vị trí ô nhịp/phách hiện tại. */
  setTempo(newBpm: number) {
    if (!this.currentSong) return null;
    const clampedBpm = Math.max(20, Math.min(260, Math.round(newBpm)));
    const oldSpb = 60 / this.currentBpm;
    const curSec = this.running ? Math.max(0, this.elapsed()) : this.pausedAtSec;
    const beatPos = curSec / oldSpb;
    this.currentBpm = clampedBpm;
    const newSpb = 60 / clampedBpm;
    const newSec = beatPos * newSpb;
    this.pausedAtSec = newSec;

    if (this.running && !this.paused) {
      return this.play(
        this.currentSong,
        clampedBpm,
        this.currentMix,
        0,
        this.currentUseSamples,
        newSec,
      );
    }
    this.timeline = buildTimeline(this.currentSong, clampedBpm, 0);
    return this.timeline;
  }

  isPaused() {
    return this.paused;
  }

  isPlaying() {
    return this.running && !this.paused;
  }

  duration() {
    return this.timeline?.total ?? 0;
  }

  barAt(sec: number) {
    if (!this.currentSong || !this.timeline) return 1;
    const barDur = this.currentSong.beatsPerBar * this.timeline.spb;
    if (barDur <= 0) return 1;
    return Math.min(this.currentSong.measures.length, Math.max(1, Math.floor(Math.max(0, sec) / barDur) + 1));
  }

  /** Đổi cách diễn tấu: áp dụng cho các nốt chưa phát, không làm đứt nhạc. */
  restyle() {
    if (!this.currentSong || !this.timeline) return;
    const needs = songNeeds(this.currentSong, this.timeline);
    if (this.currentUseSamples) void preloadSamples(needs).catch(() => undefined);
  }

  setMix(mix: Mix) {
    this.currentMix = { ...mix };
    if (!this.buses) return;
    const c = audio();
    const set = (k: keyof Mix, v: number) => this.buses![k].gain.setTargetAtTime(v, c.currentTime, 0.03);
    set("violin", mix.violin ? 0.85 : 0);
    set("viola", mix.viola ? 0.52 : 0);
    set("piano", mix.piano ? 0.72 : 0);
    set("cello", mix.cello ? 0.78 : 0);
    set("click", mix.click ? 0.45 : 0);
    const sfGains: Record<keyof Mix, number> = { violin: 0.85, viola: 0.55, piano: 0.72, cello: 0.78, click: 0 };
    for (const [k, e] of Object.entries(this.sfActive) as [keyof Mix, SfEntry | undefined][]) {
      if (e) e.bus.gain.setTargetAtTime(mix[k] ? sfGains[k] : 0, c.currentTime, 0.03);
    }
  }

  /**
   * Vị trí đang nghe thấy (giây, tính từ đầu bài; âm trong lúc đếm nhịp).
   * Đã trừ độ trễ loa: tiếng xếp lịch lúc này phải một lát sau mới ra loa, lâu nhất là tai nghe Bluetooth.
   */
  elapsed() {
    if (this.paused || !this.running || !ctx) return this.pausedAtSec;
    const lag = getAudioLatency();
    this.lag = Math.abs(lag - this.lag) > 0.04 ? lag : this.lag + (lag - this.lag) * 0.05;
    return Math.max(this.from, smoothNow(ctx) - this.startAt - this.lag);
  }

  stop() {
    this.running = false;
    this.paused = false;
    this.pausedAtSec = 0;
    this.stopActive(0.035);
  }
}

/** Phát nhanh một chuỗi nốt (nghe mẫu). Hỗ trợ tiền tố đặc biệt của bài kiểm tra. */
export function playSpec(
  spec: string,
  bpm = 80,
  opts: { vibrato?: boolean; staccato?: boolean; pizzicato?: boolean; tremolo?: boolean; trill?: boolean; harmonic?: boolean; /** giây chờ trước nốt đầu */ delay?: number } = {},
) {
  const c = audio();
  const bus = makeBus(1, 0, "violin");
  const track: Tracked[] = [];
  const t0 = c.currentTime + 0.08 + (opts.delay ?? 0);
  const spb = 60 / bpm;
  if (spec.startsWith("CHORD:")) {
    const pBus = makeBus(1, 0);
    const mids = chordMidis(spec.slice(6)).map((x) => x + 12);
    mids.forEach((m) => piano(pBus, pitchOf(m), t0, 2.2, { track }));
    mids.forEach((m, i) => piano(pBus, pitchOf(m), t0 + 2.5 + i * 0.25, 1.4, { track }));
    return { duration: 4.5, stop: () => track.forEach((n) => n.stop()) };
  }
  let staccato = !!opts.staccato;
  let pizzicato = !!opts.pizzicato;
  let tremolo = !!opts.tremolo;
  let trill = !!opts.trill;
  let harmonic = !!opts.harmonic;
  let vibIdx = -1;
  if (spec.startsWith("STACCATO:")) {
    staccato = true;
    spec = spec.slice(9);
  }
  if (spec.startsWith("PIZZ:")) {
    pizzicato = true;
    spec = spec.slice(5);
  }
  if (spec.startsWith("TREMOLO:")) {
    tremolo = true;
    spec = spec.slice(8);
  }
  if (spec.startsWith("TRILL:")) {
    trill = true;
    spec = spec.slice(6);
  }
  if (spec.startsWith("HARMONIC:")) {
    harmonic = true;
    spec = spec.slice(9);
  }
  if (spec.startsWith("VIBRATO2:")) {
    vibIdx = 1;
    spec = spec.slice(9);
  }
  let t = 0;
  // Đã có mẫu thì phát mẫu; chưa có thì lần này dùng tiếng tổng hợp và nạp sẵn cho lần sau
  // Bài hỏi nốt nào có rung thì phải dùng tiếng tổng hợp: bản thu nốt nào cũng rung
  const plain = !tremolo && !trill && !harmonic && !pizzicato && vibIdx < 0;
  const midis = plain ? parseSeq(spec).flatMap((e) => (e.note ? [noteToMidi(e.note)] : [])) : [];
  const bank = sfBank.violin;
  const sfV = plain && bank && covers(bank, midis) ? bank.sf : null;
  if (plain && !sfV) void ensureNotes(c, "violin", midis).catch(() => undefined);
  parseSeq(spec).forEach((ev, i) => {
    const dur = ev.beats * spb;
    if (ev.note) {
      const vib = opts.vibrato || i === vibIdx ? 0.009 : vibIdx >= 0 ? 0 : undefined;
      const midi = noteToMidi(ev.note);
      if (sfV) {
        const stop = sfV.start({ note: midi, time: t0 + t, detune: detune(), duration: staccato ? Math.min(dur * 0.42, 0.2) : dur * 0.96, velocity: 88 });
        track.push({ stop: () => stop() });
      } else {
        violin(bus, pitchOf(midi), t0 + t, dur * 0.96, { staccato, pizzicato, tremolo, trill, harmonic, vibrato: vib, track });
      }
    }
    t += dur;
  });
  return { duration: t, stop: () => track.forEach((n) => n.stop()) };
}

/** Phát nốt chuẩn kéo dài (cho tuner). */
export function referenceTone(note: string, seconds = 2.5) {
  const c = audio();
  const bus = makeBus(1, 0, "violin");
  const track: Tracked[] = [];
  const midi = noteToMidi(note);
  const bank = sfBank.violin;
  if (bank && covers(bank, [midi])) {
    const stop = bank.sf.start({ note: midi, detune: detune(), time: c.currentTime + 0.03, duration: seconds, velocity: 84 });
    track.push({ stop: () => stop() });
  } else {
    void ensureNotes(c, "violin", [midi]).catch(() => undefined);
    violin(bus, pitchOf(midi), c.currentTime + 0.03, seconds, { vibrato: 0, track });
  }
  return () => track.forEach((n) => n.stop());
}
