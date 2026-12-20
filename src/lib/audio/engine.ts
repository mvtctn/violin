"use client";
/**
 * Bộ tổng hợp âm thanh Web Audio sạch, ấm và nhẹ CPU cho hòa tấu 4 bè:
 * - Cộng hưởng thân đàn gỗ (Helmholtz A0, B1, Bridge Hill) gắn trên bus nhạc cụ (không tạo lặp mỗi nốt)
 * - Lõi triangle + 2 sawtooth nhẹ, vibrato tự nhiên, hỗ trợ staccato, pizzicato, tremolo, trill, harmonic
 * - Piano & Harpsichord sạch tiếng, không vỡ/rè khi đánh hợp âm dày
 * - Phòng hòa nhạc stereo mượt + bộ giới hạn đỉnh (brickwall limiter) chống méo tiếng tuyệt đối
 */
import { Soundfont } from "smplr";
import { chordMidis, midiToFreq, noteToMidi, parseSeq } from "@/lib/music";
import type { Song } from "@/content/songs";
import { Sampler, type InstrumentName, type RoomId } from "./sampler";

export type { RoomId };

let ctx: AudioContext | null = null;
let master: GainNode;
let reverbIn: GainNode;
let convNode: ConvolverNode;
let sampler: Sampler | null = null;

type SfKey = "violin" | "viola" | "cello" | "acoustic_grand_piano" | "harpsichord";
type SfEntry = { sf: Soundfont; bus: GainNode; ready: boolean };
const sfBank: Partial<Record<SfKey, SfEntry>> = {};

export type SampleState = "idle" | "loading" | "ready" | "fallback";
let samplePromise: Promise<void> | null = null;
let sampleState: SampleState = "idle";
let sampleProgress = 0;
let currentRoom: RoomId = "hall";
let currentReverbMix = 0.28;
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

export function setReverbMix(amount: number) {
  currentReverbMix = Math.max(0, Math.min(1, amount));
  if (reverbIn && ctx) {
    reverbIn.gain.setTargetAtTime(currentReverbMix * 0.45, ctx.currentTime, 0.04);
  }
}

export async function setReverbRoom(room: RoomId) {
  currentRoom = room;
  const c = audio();
  if (!sampler) sampler = new Sampler(c);
  const ir = await sampler.loadIR(room);
  if (ir && convNode) {
    convNode.buffer = ir;
  }
}

/** Độ trễ đầu ra + cơ sở (giây) để bù khi chấm nhịp và play-along. */
export function getAudioLatency(): number {
  if (!ctx) return 0;
  const outLat = (ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0;
  const baseLat = ctx.baseLatency ?? 0;
  return Math.max(0, outLat + baseLat);
}

/** Tải trước bộ mẫu cục bộ tự host (/samples/fluidr3/*-mp3.js qua smplr + woodblock + IR OpenAIR); fallback về synth nếu offline/lỗi. */
export function preloadEnsembleSamples(_instruments: InstrumentName[] = ["woodblock"]): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const c = audio();
  if (!sampler) sampler = new Sampler(c);
  if (sampleState === "ready") return Promise.resolve();
  if (samplePromise) return samplePromise;

  setSampleState("loading");
  setSampleProgress(0);

  const specs: { key: SfKey; pan: number; gain: number; reverb: number }[] = [
    { key: "violin", pan: -0.25, gain: 0.85, reverb: 1.0 },
    { key: "acoustic_grand_piano", pan: 0, gain: 0.72, reverb: 0.75 },
    { key: "viola", pan: 0.12, gain: 0.55, reverb: 0.9 },
    { key: "cello", pan: 0.3, gain: 0.78, reverb: 0.85 },
    { key: "harpsichord", pan: 0, gain: 0.65, reverb: 0.7 },
  ];

  const total = specs.length + 1; // +1 cho woodblock & IR
  let done = 0;
  const bump = () => {
    done++;
    setSampleProgress(Math.min(100, Math.round((done / total) * 100)));
  };

  const gzipStorage = {
    fetch: async (url: string) => {
      const res = await fetch(url);
      if (!res.ok || !res.body) return res;
      if (url.endsWith(".gz") && typeof DecompressionStream !== "undefined") {
        return new Response(res.body.pipeThrough(new DecompressionStream("gzip")), {
          status: res.status,
          headers: { "Content-Type": "application/javascript" },
        });
      }
      return res;
    },
  };

  samplePromise = (async () => {
    const loadSf = async ({ key, pan, gain, reverb }: { key: SfKey; pan: number; gain: number; reverb: number }) => {
      try {
        const bus = makeBus(gain, pan, undefined, reverb);
        const sf = new Soundfont(c, {
          instrumentUrl: `/samples/fluidr3/${key}-mp3.js.gz`,
          storage: gzipStorage,
          destination: bus,
        });
        const entry: SfEntry = { sf, bus, ready: false };
        sfBank[key] = entry;
        await sf.load;
        entry.ready = true;
        bump();
        return true;
      } catch {
        bump();
        return false;
      }
    };

    const [, ...sfResults] = await Promise.all([
      Promise.all([sampler!.loadInstrument("woodblock"), setReverbRoom(currentRoom)]).then(() => bump()),
      ...specs.map(loadSf),
    ]);

    const ok = sfResults.some(Boolean);
    setSampleState(ok ? "ready" : "fallback");
    if (!ok) samplePromise = null;
  })();
  return samplePromise;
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
    master.gain.value = 0.65;

    // EQ tổng: high-pass 40 Hz + giảm nhẹ vùng chói 2.8 kHz + low-pass 6.8 kHz làm mượt tiếng kéo vĩ
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 40;

    const tame = ctx.createBiquadFilter();
    tame.type = "peaking";
    tame.frequency.value = 2800;
    tame.Q.value = 1.1;
    tame.gain.value = -3.0;

    const smooth = ctx.createBiquadFilter();
    smooth.type = "lowpass";
    smooth.frequency.value = 6800;
    smooth.Q.value = 0.5;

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

    master.connect(hp).connect(tame).connect(smooth).connect(comp).connect(limiter).connect(ctx.destination);

    convNode = ctx.createConvolver();
    convNode.buffer = concertHallIR(ctx, 1.4, 3.4);
    reverbIn = ctx.createGain();
    reverbIn.gain.value = currentReverbMix * 0.45;
    reverbIn.connect(convNode).connect(master);

    if (!sampler) sampler = new Sampler(ctx);

    // Khôi phục AudioContext trên iOS/Safari khi tab bị gián đoạn (interrupted / suspended)
    const resumeIfNeeded = () => {
      if (ctx && (ctx.state === "suspended" || (ctx.state as string) === "interrupted")) {
        void ctx.resume().catch(() => undefined);
      }
    };
    ctx.addEventListener("statechange", resumeIfNeeded);
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") resumeIfNeeded();
      });
      window.addEventListener("touchstart", resumeIfNeeded, { passive: true });
    }
  }
  if (ctx.state === "suspended" || (ctx.state as string) === "interrupted") void ctx.resume().catch(() => undefined);
  return ctx;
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
export function makeBus(gain = 1, pan = 0, stringKind?: StringKind, reverbSend = 1): GainNode {
  const c = audio();
  const g = c.createGain();
  g.gain.value = gain;

  const out = c.createGain();
  out.gain.value = 1;
  if (stringKind) attachStringFormants(c, g, stringKind, out);
  else g.connect(out);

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

export type TimedNote = { t: number; dur: number; note: string; midi: number; index: number };
export type Timeline = {
  spb: number;
  violin: TimedNote[];
  viola: { t: number; dur: number; midi: number }[];
  piano: { t: number; dur: number; midi: number }[];
  cello: { t: number; dur: number; midi: number }[];
  beats: { t: number; accent: boolean }[];
  total: number;
  countIn: number;
};

/** Dựng dòng thời gian (giây, tính từ 0) cho giai điệu + hòa âm 4 bè (Violin, Viola, Piano/Harpsichord, Cello). */
export function buildTimeline(song: Song, bpm: number, countInBars = 1): Timeline {
  const spb = 60 / bpm;
  const B = song.beatsPerBar;
  const offset = countInBars * B * spb;
  const tl: Timeline = { spb, violin: [], viola: [], piano: [], cello: [], beats: [], total: 0, countIn: offset };
  for (let i = 0; i < countInBars * B; i++) tl.beats.push({ t: i * spb, accent: i % B === 0 });
  let idx = 0;
  song.measures.forEach((m, mi) => {
    const bar0 = offset + mi * B * spb;
    for (let b = 0; b < B; b++) tl.beats.push({ t: bar0 + b * spb, accent: b === 0 });
    let beat = 0;
    for (const ev of parseSeq(m.n)) {
      if (ev.note) tl.violin.push({ t: bar0 + beat * spb, dur: ev.beats * spb, note: ev.note, midi: noteToMidi(ev.note), index: idx++ });
      beat += ev.beats;
    }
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
  tl.total = offset + song.measures.length * B * spb;
  return tl;
}

export type Mix = { violin: boolean; viola: boolean; piano: boolean; cello: boolean; click: boolean };

/** Phát hòa tấu 4 bè + metronome bằng Lookahead Scheduler (chỉ lập lịch trước ~0.35s) và SoundFont cục bộ tự host (fallback về synth). */
export class Ensemble {
  private nodes: { end: number; stop: (t?: number) => void }[] = [];
  private buses: Record<keyof Mix, GainNode> | null = null;
  private sfActive: Partial<Record<keyof Mix, SfEntry>> = {};
  private timer: number | null = null;
  startAt = 0;
  timeline: Timeline | null = null;

  play(song: Song, bpm: number, mix: Mix, countInBars = 1, useSamples = true) {
    this.stop();
    const c = audio();
    if (useSamples) void preloadEnsembleSamples();
    const tl = buildTimeline(song, bpm, countInBars);
    this.timeline = tl;

    // Đặt vị trí stereo: violin -0.25, viola +0.12, piano 0, cello +0.3; mỗi nhạc cụ có send reverb riêng
    const buses = {
      violin: makeBus(mix.violin ? 0.85 : 0, -0.25, "violin", 1.0),
      viola: makeBus(mix.viola ? 0.52 : 0, 0.12, "viola", 0.9),
      piano: makeBus(mix.piano ? 0.72 : 0, 0, undefined, 0.75),
      cello: makeBus(mix.cello ? 0.78 : 0, 0.3, "cello", 0.85),
      click: makeBus(mix.click ? 0.32 : 0, 0, undefined, 0.12),
    };
    this.buses = buses;
    this.sfActive = {};
    const t0 = c.currentTime + 0.12;
    this.startAt = t0;

    const countInBeats = Math.round(tl.countIn / tl.spb);
    const countInBus = !mix.click ? makeBus(0.28, 0, undefined, 0.08) : null;
    if (countInBus) {
      const ref = countInBus;
      this.nodes.push({
        end: t0 + tl.countIn + 0.5,
        stop: () => setTimeout(() => ref.disconnect(), 250),
      });
    }

    const useSf = (mixKey: keyof Mix, sfKey: SfKey, defaultGain: number): SfEntry | null => {
      if (!useSamples) return null;
      const e = sfBank[sfKey];
      if (!e?.ready) return null;
      e.bus.gain.setValueAtTime(mix[mixKey] ? defaultGain : 0, c.currentTime);
      this.sfActive[mixKey] = e;
      return e;
    };

    const keySfName: SfKey = song.piano === "harpsichord" ? "harpsichord" : "acoustic_grand_piano";
    const keySynth = song.piano === "harpsichord" ? harpsichord : piano;

    let iBeat = 0;
    let iViolin = 0;
    let iViola = 0;
    let iCello = 0;
    let iPiano = 0;

    const scheduleAhead = () => {
      const now = c.currentTime;
      const horizon = now + 0.35;

      if (this.nodes.length > 64) {
        this.nodes = this.nodes.filter((n) => n.end > now - 0.1);
      }

      while (iBeat < tl.beats.length && t0 + tl.beats[iBeat].t <= horizon) {
        const b = tl.beats[iBeat];
        const bt = t0 + b.t;
        const tracked: Tracked[] = [];
        click(buses.click, bt, b.accent, tracked);
        if (countInBus && iBeat < countInBeats) click(countInBus, bt, b.accent, tracked);
        for (const tr of tracked) this.nodes.push({ end: bt + 0.35, stop: (t) => tr.stop(t) });
        iBeat++;
      }

      const sfViolin = this.sfActive.violin ?? useSf("violin", "violin", 0.85);
      while (iViolin < tl.violin.length && t0 + tl.violin[iViolin].t <= horizon) {
        const n = tl.violin[iViolin];
        const nt = t0 + n.t;
        const dur = n.dur * 0.97;
        if (sfViolin) {
          const stop = sfViolin.sf.start({ note: n.midi, time: nt, duration: dur, velocity: 88 });
          this.nodes.push({ end: nt + dur + 0.25, stop: () => stop() });
        } else {
          const tracked: Tracked[] = [];
          violin(buses.violin, midiToFreq(n.midi), nt, dur, { track: tracked });
          for (const tr of tracked) this.nodes.push({ end: nt + dur + 0.25, stop: (t) => tr.stop(t) });
        }
        iViolin++;
      }

      const sfViola = this.sfActive.viola ?? useSf("viola", "viola", 0.55);
      while (iViola < tl.viola.length && t0 + tl.viola[iViola].t <= horizon) {
        const n = tl.viola[iViola];
        const nt = t0 + n.t;
        const dur = n.dur * 0.96;
        if (sfViola) {
          const stop = sfViola.sf.start({ note: n.midi, time: nt, duration: dur, velocity: 65 });
          this.nodes.push({ end: nt + dur + 0.25, stop: () => stop() });
        } else {
          const tracked: Tracked[] = [];
          viola(buses.viola, midiToFreq(n.midi), nt, dur, { track: tracked, gain: 0.68 });
          for (const tr of tracked) this.nodes.push({ end: nt + dur + 0.25, stop: (t) => tr.stop(t) });
        }
        iViola++;
      }

      const sfCello = this.sfActive.cello ?? useSf("cello", "cello", 0.78);
      while (iCello < tl.cello.length && t0 + tl.cello[iCello].t <= horizon) {
        const n = tl.cello[iCello];
        const nt = t0 + n.t;
        const dur = n.dur * 0.95;
        if (sfCello) {
          const stop = sfCello.sf.start({ note: n.midi, time: nt, duration: dur, velocity: 78 });
          this.nodes.push({ end: nt + dur + 0.25, stop: () => stop() });
        } else {
          const tracked: Tracked[] = [];
          cello(buses.cello, midiToFreq(n.midi), nt, dur, { track: tracked, gain: 0.8 });
          for (const tr of tracked) this.nodes.push({ end: nt + dur + 0.25, stop: (t) => tr.stop(t) });
        }
        iCello++;
      }

      const sfKeys = this.sfActive.piano ?? useSf("piano", keySfName, song.piano === "harpsichord" ? 0.62 : 0.72);
      while (iPiano < tl.piano.length && t0 + tl.piano[iPiano].t <= horizon) {
        const n = tl.piano[iPiano];
        const nt = t0 + n.t;
        if (sfKeys) {
          const stop = sfKeys.sf.start({ note: n.midi, time: nt, duration: n.dur, velocity: 70 });
          this.nodes.push({ end: nt + n.dur + 0.35, stop: () => stop() });
        } else {
          const tracked: Tracked[] = [];
          keySynth(buses.piano, midiToFreq(n.midi), nt, n.dur, { track: tracked, gain: 0.7 });
          for (const tr of tracked) this.nodes.push({ end: nt + n.dur + 0.6, stop: (t) => tr.stop(t) });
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

  setMix(mix: Mix) {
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

  /** Thời gian đã phát (giây, tính từ đầu dòng thời gian). */
  elapsed() {
    return ctx ? ctx.currentTime - this.startAt : 0;
  }

  stop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    const c = ctx;
    for (const n of this.nodes) {
      try {
        n.stop(c ? c.currentTime + 0.04 : undefined);
      } catch {
        /* đã dừng */
      }
    }
    this.nodes = [];
    if (this.buses && c) {
      for (const b of Object.values(this.buses)) {
        b.gain.setTargetAtTime(0, c.currentTime, 0.02);
        setTimeout(() => b.disconnect(), 300);
      }
    }
    this.buses = null;
  }
}

/** Phát nhanh một chuỗi nốt (nghe mẫu). Hỗ trợ tiền tố đặc biệt của bài kiểm tra. */
export function playSpec(
  spec: string,
  bpm = 80,
  opts: { vibrato?: boolean; staccato?: boolean; pizzicato?: boolean; tremolo?: boolean; trill?: boolean; harmonic?: boolean } = {},
) {
  const c = audio();
  void preloadEnsembleSamples(["violin", "woodblock"]);
  const bus = makeBus(1, 0, "violin");
  const track: Tracked[] = [];
  const t0 = c.currentTime + 0.08;
  const spb = 60 / bpm;
  if (spec.startsWith("CHORD:")) {
    const pBus = makeBus(1, 0);
    const mids = chordMidis(spec.slice(6)).map((x) => x + 12);
    mids.forEach((m) => piano(pBus, midiToFreq(m), t0, 2.2, { track }));
    mids.forEach((m, i) => piano(pBus, midiToFreq(m), t0 + 2.5 + i * 0.25, 1.4, { track }));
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
  const sfV = sfBank.violin?.ready ? sfBank.violin.sf : null;
  parseSeq(spec).forEach((ev, i) => {
    const dur = ev.beats * spb;
    if (ev.note) {
      const vib = opts.vibrato || i === vibIdx ? 0.009 : vibIdx >= 0 ? 0 : undefined;
      const midi = noteToMidi(ev.note);
      if (sfV && !tremolo && !trill && !harmonic && !staccato && !pizzicato) {
        const stop = sfV.start({ note: midi, time: t0 + t, duration: dur * 0.96, velocity: 88 });
        track.push({ stop: () => stop() });
      } else {
        violin(bus, midiToFreq(midi), t0 + t, dur * 0.96, { staccato, pizzicato, tremolo, trill, harmonic, vibrato: vib, track });
      }
    }
    t += dur;
  });
  return { duration: t, stop: () => track.forEach((n) => n.stop()) };
}

/** Phát nốt chuẩn kéo dài (cho tuner). */
export function referenceTone(note: string, seconds = 2.5) {
  const c = audio();
  void preloadEnsembleSamples(["woodblock"]);
  const bus = makeBus(1, 0, "violin");
  const track: Tracked[] = [];
  const midi = noteToMidi(note);
  if (sfBank.violin?.ready) {
    const stop = sfBank.violin.sf.start({ note: midi, time: c.currentTime + 0.03, duration: seconds, velocity: 84 });
    track.push({ stop: () => stop() });
  } else {
    violin(bus, midiToFreq(midi), c.currentTime + 0.03, seconds, { vibrato: 0, track });
  }
  return () => track.forEach((n) => n.stop());
}
