"use client";
/**
 * Bộ tổng hợp âm thanh bằng Web Audio: violin, cello (vĩ kéo), piano, tiếng gõ nhịp.
 * Không dùng file mẫu: mọi âm thanh được tạo trực tiếp trong trình duyệt.
 */
import { chordMidis, midiToFreq, noteToMidi, parseSeq } from "@/lib/music";
import type { Song } from "@/content/songs";

let ctx: AudioContext | null = null;
let master: GainNode;
let reverbIn: GainNode;

function impulse(c: AudioContext, seconds = 2.2, decay = 2.6) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
    const conv = ctx.createConvolver();
    conv.buffer = impulse(ctx);
    reverbIn = ctx.createGain();
    reverbIn.gain.value = 0.22;
    reverbIn.connect(conv).connect(master);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Bus đầu ra có gửi sang reverb. */
export function makeBus(gain = 1): GainNode {
  const c = audio();
  const g = c.createGain();
  g.gain.value = gain;
  g.connect(master);
  g.connect(reverbIn);
  return g;
}

type Tracked = { stop: (t?: number) => void };
export type VoiceOpts = { vibrato?: number; staccato?: boolean; gain?: number; track?: Tracked[] };

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function peak(c: AudioContext, f: number, gain: number, q = 1.2) {
  const p = c.createBiquadFilter();
  p.type = "peaking";
  p.frequency.value = f;
  p.gain.value = gain;
  p.Q.value = q;
  return p;
}

/** Nhạc cụ dây kéo vĩ (violin / cello): 2 sóng răng cưa lệch nhẹ + cộng hưởng thân đàn + tiếng vĩ + vibrato. */
function bowed(kind: "violin" | "cello", dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const len = o.staccato ? Math.min(dur * 0.45, 0.22) : dur;
  const atk = o.staccato ? 0.015 : kind === "cello" ? 0.09 : 0.06;
  const rel = o.staccato ? 0.05 : 0.14;
  const out = c.createGain();
  const amp = (o.gain ?? 1) * (kind === "cello" ? 0.22 : 0.16);
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + atk);
  out.gain.setTargetAtTime(amp * 0.85, t + atk, 0.2);
  out.gain.setValueAtTime(amp * 0.85, t + Math.max(atk, len - 0.01));
  out.gain.linearRampToValueAtTime(0, t + len + rel);

  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = kind === "cello" ? 50 : 180;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = kind === "cello" ? 2400 : 5200;
  lp.Q.value = 0.6;
  const chain =
    kind === "cello"
      ? [hp, peak(c, 210, 6), peak(c, 600, -3), peak(c, 1500, 3), lp]
      : [hp, peak(c, 290, 5), peak(c, 700, -4, 1.5), peak(c, 1150, 3), peak(c, 2900, 6, 1), lp];
  chain.reduce<AudioNode>((a, b) => (a.connect(b), b), out);
  chain[chain.length - 1].connect(dest);

  const vibDepth = o.vibrato ?? (dur > 0.6 && !o.staccato ? 0.0035 : 0.0008);
  const lfo = c.createOscillator();
  lfo.frequency.value = kind === "cello" ? 5 : 5.7;
  const lfoGain = c.createGain();
  lfoGain.gain.setValueAtTime(0, t);
  lfoGain.gain.linearRampToValueAtTime(freq * vibDepth, t + Math.min(0.35, len * 0.6));
  lfo.connect(lfoGain);

  const end = t + len + rel + 0.05;
  for (const det of [-4, 5]) {
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.value = det;
    lfoGain.connect(osc.frequency);
    const g = c.createGain();
    g.gain.value = 0.5;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  }
  // Tiếng ma sát vĩ
  const n = c.createBufferSource();
  n.buffer = noise(c);
  n.loop = true;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = Math.min(freq * 3, 6000);
  bp.Q.value = 2;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0, t);
  ng.gain.linearRampToValueAtTime(0.06 * amp, t + atk);
  ng.gain.linearRampToValueAtTime(0.02 * amp, t + atk + 0.15);
  ng.gain.linearRampToValueAtTime(0, t + len + rel);
  n.connect(bp).connect(ng).connect(out);
  n.start(t);
  n.stop(end);
  lfo.start(t);
  lfo.stop(end);
  o.track?.push(n, lfo);
}

export const violin = (dest: AudioNode, freq: number, t: number, dur: number, o?: VoiceOpts) => bowed("violin", dest, freq, t, dur, o);
export const cello = (dest: AudioNode, freq: number, t: number, dur: number, o?: VoiceOpts) => bowed("cello", dest, freq, t, dur, o);

/** Piano: các họa âm sine tắt dần theo hàm mũ, họa âm cao tắt nhanh hơn. */
export function piano(dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const amps = [1, 0.45, 0.22, 0.12, 0.07, 0.04];
  const out = c.createGain();
  const amp = (o.gain ?? 1) * 0.11;
  const decay = Math.max(0.5, 2.2 - Math.log2(freq / 130) * 0.5);
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.006);
  out.gain.setTargetAtTime(0, t + 0.006, decay / 3);
  out.gain.setTargetAtTime(0, t + dur, 0.09);
  out.connect(dest);
  const end = t + dur + 0.6;
  amps.forEach((a, i) => {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq * (i + 1) * (1 + 0.0004 * i * i);
    const g = c.createGain();
    g.gain.setValueAtTime(a, t);
    g.gain.setTargetAtTime(0, t, decay / (2 + i * 1.5));
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  });
}

export function click(dest: AudioNode, t: number, accent = false, track?: Tracked[]) {
  const c = audio();
  const osc = c.createOscillator();
  osc.frequency.value = accent ? 1600 : 1050;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(accent ? 0.5 : 0.3, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + 0.08);
  track?.push(osc);
}

/* ---------------- Dòng thời gian ---------------- */

export type TimedNote = { t: number; dur: number; note: string; midi: number; index: number };
export type Timeline = {
  spb: number;
  violin: TimedNote[];
  piano: { t: number; dur: number; midi: number }[];
  cello: { t: number; dur: number; midi: number }[];
  beats: { t: number; accent: boolean }[];
  total: number;
  countIn: number;
};

/** Dựng dòng thời gian (giây, tính từ 0) cho giai điệu + phần đệm sinh tự động từ hợp âm. */
export function buildTimeline(song: Song, bpm: number, countInBars = 1): Timeline {
  const spb = 60 / bpm;
  const B = song.beatsPerBar;
  const offset = countInBars * B * spb;
  const tl: Timeline = { spb, violin: [], piano: [], cello: [], beats: [], total: 0, countIn: offset };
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
      const fifth = root + 7;
      // Cello
      if (song.cello === "root-fifth" && span >= 2) {
        tl.cello.push({ t: t0, dur: (span / 2) * spb, midi: root - 12 });
        tl.cello.push({ t: t0 + (span / 2) * spb, dur: (span / 2) * spb, midi: fifth - 12 });
      } else if (song.cello === "root" && span >= 2) {
        for (let k = 0; k < span; k += 1) tl.cello.push({ t: t0 + k * spb, dur: spb * 0.95, midi: root - 12 });
      } else {
        tl.cello.push({ t: t0, dur: span * spb, midi: root - 12 });
      }
      // Piano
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

export type Mix = { violin: boolean; piano: boolean; cello: boolean; click: boolean };

/** Phát hòa tấu. Có thể bật/tắt từng nhạc cụ trong lúc phát. */
export class Ensemble {
  private nodes: Tracked[] = [];
  private buses: Record<keyof Mix, GainNode> | null = null;
  startAt = 0;
  timeline: Timeline | null = null;

  play(song: Song, bpm: number, mix: Mix, countInBars = 1) {
    this.stop();
    const c = audio();
    const tl = buildTimeline(song, bpm, countInBars);
    this.timeline = tl;
    const buses = {
      violin: makeBus(mix.violin ? 1 : 0),
      piano: makeBus(mix.piano ? 0.9 : 0),
      cello: makeBus(mix.cello ? 1 : 0),
      click: makeBus(mix.click ? 0.6 : 0),
    };
    this.buses = buses;
    const t0 = c.currentTime + 0.15;
    this.startAt = t0;
    for (const b of tl.beats) click(buses.click, t0 + b.t, b.accent, this.nodes);
    // Luôn gõ nhịp dẫn vào bài, kể cả khi tắt metronome.
    if (!mix.click) for (const b of tl.beats.slice(0, Math.round(tl.countIn / tl.spb))) click(buses.violin.context.destination, t0 + b.t, b.accent, this.nodes);
    for (const n of tl.violin) violin(buses.violin, midiToFreq(n.midi), t0 + n.t, n.dur * 0.97, { track: this.nodes });
    for (const n of tl.cello) cello(buses.cello, midiToFreq(n.midi), t0 + n.t, n.dur * 0.95, { track: this.nodes, gain: 0.9 });
    for (const n of tl.piano) piano(buses.piano, midiToFreq(n.midi), t0 + n.t, n.dur, { track: this.nodes, gain: 0.8 });
    return tl;
  }

  setMix(mix: Mix) {
    if (!this.buses) return;
    const c = audio();
    const set = (k: keyof Mix, v: number) => this.buses![k].gain.setTargetAtTime(v, c.currentTime, 0.03);
    set("violin", mix.violin ? 1 : 0);
    set("piano", mix.piano ? 0.9 : 0);
    set("cello", mix.cello ? 1 : 0);
    set("click", mix.click ? 0.6 : 0);
  }

  /** Thời gian đã phát (giây, tính từ đầu dòng thời gian). */
  elapsed() {
    return ctx ? ctx.currentTime - this.startAt : 0;
  }

  stop() {
    const c = ctx;
    for (const n of this.nodes) {
      try {
        n.stop(c ? c.currentTime + 0.05 : undefined);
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
export function playSpec(spec: string, bpm = 80, opts: { vibrato?: boolean; staccato?: boolean } = {}) {
  const c = audio();
  const bus = makeBus(1);
  const track: Tracked[] = [];
  const t0 = c.currentTime + 0.08;
  const spb = 60 / bpm;
  if (spec.startsWith("CHORD:")) {
    const mids = chordMidis(spec.slice(6)).map((x) => x + 12);
    mids.forEach((m) => piano(bus, midiToFreq(m), t0, 2.2, { track }));
    mids.forEach((m, i) => piano(bus, midiToFreq(m), t0 + 2.5 + i * 0.25, 1.4, { track }));
    return { duration: 4.5, stop: () => track.forEach((n) => n.stop()) };
  }
  let staccato = !!opts.staccato;
  let vibIdx = -1;
  if (spec.startsWith("STACCATO:")) {
    staccato = true;
    spec = spec.slice(9);
  }
  if (spec.startsWith("VIBRATO2:")) {
    vibIdx = 1;
    spec = spec.slice(9);
  }
  let t = 0;
  parseSeq(spec).forEach((ev, i) => {
    const dur = ev.beats * spb;
    if (ev.note) {
      const vib = opts.vibrato || i === vibIdx ? 0.009 : vibIdx >= 0 ? 0 : undefined;
      violin(bus, midiToFreq(noteToMidi(ev.note)), t0 + t, dur * 0.96, { staccato, vibrato: vib, track });
    }
    t += dur;
  });
  return { duration: t, stop: () => track.forEach((n) => n.stop()) };
}

/** Phát nốt chuẩn kéo dài (cho tuner). */
export function referenceTone(note: string, seconds = 2.5) {
  const bus = makeBus(1);
  const track: Tracked[] = [];
  violin(bus, midiToFreq(noteToMidi(note)), audio().currentTime + 0.03, seconds, { vibrato: 0, track });
  return () => track.forEach((n) => n.stop());
}
