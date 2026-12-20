"use client";
/**
 * Bộ tổng hợp âm thanh Web Audio chân thật cho nhạc cụ dây & hòa tấu:
 * - Cộng hưởng thân đàn gỗ (Helmholtz A0, B1-, B1+, Bridge Hill) cho Violin, Viola, Cello
 * - Ma sát nhựa thông (rosin attack + bow hair noise), lõi âm ấm (triangle + dual detuned sawtooth)
 * - Bộ lọc động theo lực vĩ, vibrato tự nhiên (trễ khởi phát + điều biên nhẹ), hỗ trợ pizzicato
 * - Piano (búa gõ + 6 họa âm phi điều hòa + bộ lọc tắt dần) & Harpsichord (gẩy dây Baroque)
 * - Không gian phòng hòa nhạc stereo (early reflections + diffused hall tail) & panning từng nhạc cụ
 */
import { chordMidis, midiToFreq, noteToMidi, parseSeq } from "@/lib/music";
import type { Song } from "@/content/songs";

let ctx: AudioContext | null = null;
let master: GainNode;
let reverbIn: GainNode;

/** Tạo Impulse Response phòng hòa nhạc stereo: phản xạ sớm (5–65ms) + đuôi âm mượt lọc ấm. */
function concertHallIR(c: AudioContext, seconds = 1.85, decay = 2.9) {
  const sr = c.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = c.createBuffer(2, len, sr);
  const taps = [0.008, 0.014, 0.021, 0.031, 0.043, 0.058];
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const w = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      // Lọc thông thấp 1 cực để đuôi phòng gỗ ấm, không gắt
      lp = lp * 0.62 + w * 0.38;
      d[i] = lp;
    }
    taps.forEach((sec, k) => {
      const idx = Math.min(len - 1, Math.floor((sec + ch * 0.0023) * sr));
      d[idx] += (k % 2 === 0 ? 1 : -1) * 0.28 * Math.pow(0.78, k);
    });
  }
  return buf;
}

export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = 0.82;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.18;
    master.connect(comp).connect(ctx.destination);
    const conv = ctx.createConvolver();
    conv.buffer = concertHallIR(ctx);
    reverbIn = ctx.createGain();
    reverbIn.gain.value = 0.24;
    reverbIn.connect(conv).connect(master);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Bus đầu ra có gửi sang reverb phòng hòa nhạc và hỗ trợ pan stereo. */
export function makeBus(gain = 1, pan = 0): GainNode {
  const c = audio();
  const g = c.createGain();
  g.gain.value = gain;
  if (pan !== 0 && typeof c.createStereoPanner === "function") {
    const p = c.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(master);
    p.connect(reverbIn);
  } else {
    g.connect(master);
    g.connect(reverbIn);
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

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // Nhiễu hồng nhẹ tự nhiên hơn nhiễu trắng
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      d[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.18) * 1.4));
    }
  }
  return noiseBuf;
}

function peak(c: AudioContext, f: number, gain: number, q = 1.4) {
  const p = c.createBiquadFilter();
  p.type = "peaking";
  p.frequency.value = f;
  p.gain.value = gain;
  p.Q.value = q;
  return p;
}

type StringKind = "violin" | "viola" | "cello";

function bodyFormants(c: AudioContext, kind: StringKind): BiquadFilterNode[] {
  if (kind === "cello") {
    return [
      peak(c, 68, 6.5, 2.8),   // A0 không khí hộp đàn
      peak(c, 185, 5.5, 2.2),  // B1 cộng hưởng thân
      peak(c, 520, -4, 1.3),
      peak(c, 980, 4.5, 1.6),  // Bridge hill cello
    ];
  }
  if (kind === "viola") {
    return [
      peak(c, 225, 5.5, 2.8),  // A0 viola
      peak(c, 395, 4.5, 2.4),  // B1
      peak(c, 820, -4.5, 1.4),
      peak(c, 1750, 5, 1.6),   // Bridge hill viola
    ];
  }
  // Violin Stradivarius-style formant curve
  return [
    peak(c, 280, 6, 3.2),    // A0 Helmholtz
    peak(c, 460, 4, 2.4),    // B1-
    peak(c, 535, 4.5, 2.6),  // B1+
    peak(c, 950, -5, 1.4),   // Khoảng lõm giữa thân & ngựa
    peak(c, 2450, 6.5, 1.7), // Bridge hill (độ sáng gỗ vân sam)
  ];
}

/** Nhạc cụ dây kéo vĩ (violin / viola / cello): lõi triangle + 2 sawtooth + formant gỗ + ma sát vĩ + vibrato. */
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
    const step = 0.088;
    for (let off = 0; off < dur - 0.02; off += step) {
      const slice = Math.min(step * 0.92, dur - off);
      bowed(kind, dest, freq, t + off, slice, { ...o, tremolo: false, staccato: true, gain: (o.gain ?? 1) * (off === 0 ? 1 : 0.85) });
    }
    return;
  }
  if (o.trill && dur > 0.18) {
    const step = 0.095;
    const upper = freq * Math.pow(2, 2 / 12);
    let k = 0;
    for (let off = 0; off < dur - 0.02; off += step) {
      const slice = Math.min(step * 0.96, dur - off);
      bowed(kind, dest, k % 2 === 0 ? freq : upper, t + off, slice, { ...o, trill: false, vibrato: 0, gain: (o.gain ?? 1) * 0.92 });
      k++;
    }
    return;
  }
  const len = o.staccato ? Math.min(dur * 0.42, 0.2) : dur;
  const atk = o.staccato ? 0.014 : kind === "cello" ? 0.085 : kind === "viola" ? 0.07 : 0.055;
  const rel = o.staccato ? 0.06 : 0.16;
  const out = c.createGain();
  const baseAmp = kind === "cello" ? 0.23 : kind === "viola" ? 0.15 : 0.175;
  const amp = (o.gain ?? 1) * baseAmp;

  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + atk);
  out.gain.setTargetAtTime(amp * 0.88, t + atk, 0.22);
  out.gain.setValueAtTime(amp * 0.86, t + Math.max(atk, len - 0.012));
  out.gain.linearRampToValueAtTime(0, t + len + rel);

  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = kind === "cello" ? 48 : kind === "viola" ? 115 : 175;

  // Bộ lọc thông thấp động theo lực kéo vĩ: mở sáng khi kéo vào rồi dịu nhẹ
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  const maxCut = kind === "cello" ? 2600 : kind === "viola" ? 4100 : 5400;
  lp.frequency.setValueAtTime(maxCut * 0.65, t);
  lp.frequency.linearRampToValueAtTime(maxCut, t + atk * 1.4);
  lp.frequency.setTargetAtTime(maxCut * 0.82, t + atk * 1.4, 0.35);
  lp.Q.value = 0.65;

  const chain: AudioNode[] = [hp, ...bodyFormants(c, kind), lp];
  chain.reduce<AudioNode>((a, b) => (a.connect(b), b), out);
  chain[chain.length - 1].connect(dest);

  // Vibrato tự nhiên: trễ nhẹ rồi tăng dần, kèm điều biên rất nhẹ
  const vibDepth = o.vibrato ?? (dur > 0.55 && !o.staccato ? 0.0038 : 0.0007);
  const lfo = c.createOscillator();
  lfo.frequency.value = kind === "cello" ? 4.9 : kind === "viola" ? 5.3 : 5.75;
  const lfoGain = c.createGain();
  lfoGain.gain.setValueAtTime(0, t);
  lfoGain.gain.linearRampToValueAtTime(freq * vibDepth, t + Math.min(0.32, len * 0.55));
  lfo.connect(lfoGain);

  const end = t + len + rel + 0.06;

  // Lõi cơ bản ấm (triangle) giúp tiếng dây không bị mỏng kiểu synth
  const core = c.createOscillator();
  core.type = "triangle";
  core.frequency.setValueAtTime(freq, t);
  lfoGain.connect(core.frequency);
  const coreG = c.createGain();
  coreG.gain.value = 0.38;
  core.connect(coreG).connect(out);
  core.start(t);
  core.stop(end);
  o.track?.push(core);

  // 2 sóng răng cưa lệch nhẹ tạo độ dày họa âm dây kéo
  for (const det of [-3.5, 4.5]) {
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.value = det;
    lfoGain.connect(osc.frequency);
    const g = c.createGain();
    g.gain.value = 0.34;
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  }

  // Tiếng nhựa thông chạm dây lúc bắt đầu kéo vĩ + ma sát lông vĩ rất nhẹ
  const n = c.createBufferSource();
  n.buffer = noise(c);
  n.loop = true;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = Math.min(freq * 2.8, 5200);
  bp.Q.value = 1.8;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0, t);
  ng.gain.linearRampToValueAtTime(0.085 * amp, t + Math.min(0.025, atk));
  ng.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.018 * amp), t + atk + 0.14);
  ng.gain.linearRampToValueAtTime(0, t + len + rel);
  n.connect(bp).connect(ng).connect(out);
  n.start(t);
  n.stop(end);

  lfo.start(t);
  lfo.stop(end);
  o.track?.push(n, lfo);
}

/** Pizzicato: gẩy dây đàn với cú bật nhanh và cộng hưởng thân gỗ. */
function pluckedString(kind: StringKind, dest: AudioNode, freq: number, t: number, o: VoiceOpts = {}) {
  const c = audio();
  const out = c.createGain();
  const amp = (o.gain ?? 1) * (kind === "cello" ? 0.28 : 0.22);
  const decay = kind === "cello" ? 0.55 : 0.38;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.005);
  out.gain.exponentialRampToValueAtTime(0.0008, t + decay);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(Math.min(freq * 5, 4500), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.4, 300), t + decay * 0.7);
  const chain: AudioNode[] = [...bodyFormants(c, kind), lp];
  chain.reduce<AudioNode>((a, b) => (a.connect(b), b), out);
  chain[chain.length - 1].connect(dest);

  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = freq;
  const osc2 = c.createOscillator();
  osc2.type = "sawtooth";
  osc2.frequency.value = freq;
  const g2 = c.createGain();
  g2.gain.value = 0.35;
  osc.connect(out);
  osc2.connect(g2).connect(out);
  osc.start(t);
  osc2.start(t);
  osc.stop(t + decay + 0.05);
  osc2.stop(t + decay + 0.05);
  o.track?.push(osc, osc2);
}

/** Bồi âm (Harmonic / Flageolet): âm thanh trong suốt, thuần khiết như tiếng sáo. */
function harmonicTone(dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const out = c.createGain();
  const amp = (o.gain ?? 1) * 0.16;
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.08);
  out.gain.setValueAtTime(amp * 0.9, t + Math.max(0.09, dur - 0.02));
  out.gain.linearRampToValueAtTime(0, t + dur + 0.18);
  out.connect(dest);

  const end = t + dur + 0.22;
  for (const [mult, lv] of [
    [1, 0.85],
    [2, 0.18],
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

/** Piano: búa gõ thoáng + 6 họa âm phi điều hòa + bộ lọc tắt dần tự nhiên. */
export function piano(dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const amps = [1, 0.46, 0.24, 0.13, 0.075, 0.04];
  const out = c.createGain();
  const amp = (o.gain ?? 1) * 0.12;
  const decay = Math.max(0.55, 2.4 - Math.log2(freq / 130) * 0.48);

  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(Math.min(freq * 9, 9500), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.2, 650), t + decay * 0.8);

  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.005);
  out.gain.setTargetAtTime(0, t + 0.006, decay / 2.8);
  out.gain.setTargetAtTime(0, t + dur, 0.09);
  out.connect(lp).connect(dest);

  // Tiếng búa nỉ gõ dây rất ngắn lúc chạm phím
  const thump = c.createBufferSource();
  thump.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = Math.min(freq * 3.5, 3200);
  bp.Q.value = 1.4;
  const tg = c.createGain();
  tg.gain.setValueAtTime(amp * 0.28, t);
  tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
  thump.connect(bp).connect(tg).connect(dest);
  thump.start(t);
  thump.stop(t + 0.025);
  o.track?.push(thump);

  const end = t + dur + 0.65;
  amps.forEach((a, i) => {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq * (i + 1) * (1 + 0.00035 * i * i);
    const g = c.createGain();
    g.gain.setValueAtTime(a, t);
    g.gain.setTargetAtTime(0, t, decay / (2 + i * 1.45));
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(end);
    o.track?.push(osc);
  });
}

/** Harpsichord (đàn clavecin Baroque): gẩy dây sáng, rõ nét cho nhạc Bach, Vivaldi, Pachelbel. */
export function harpsichord(dest: AudioNode, freq: number, t: number, dur: number, o: VoiceOpts = {}) {
  const c = audio();
  const out = c.createGain();
  const amp = (o.gain ?? 1) * 0.09;
  const decay = Math.max(0.4, 1.4 - Math.log2(freq / 160) * 0.3);
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(amp, t + 0.003);
  out.gain.setTargetAtTime(0, t + 0.004, decay / 2.2);
  out.gain.setTargetAtTime(0, t + dur, 0.04);

  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(Math.min(freq * 11, 10000), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.5, 900), t + decay);
  out.connect(lp).connect(dest);

  const end = t + dur + 0.35;
  for (const [mult, lv] of [
    [1, 0.65],
    [2, 0.45],
    [3, 0.28],
    [4, 0.16],
  ] as const) {
    const osc = c.createOscillator();
    osc.type = mult === 1 ? "sawtooth" : "triangle";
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
      // Cello (âm trầm)
      if (song.cello === "root-fifth" && span >= 2) {
        tl.cello.push({ t: t0, dur: (span / 2) * spb, midi: root - 12 });
        tl.cello.push({ t: t0 + (span / 2) * spb, dur: (span / 2) * spb, midi: fifth - 12 });
      } else if (song.cello === "root" && span >= 2) {
        for (let k = 0; k < span; k += 1) tl.cello.push({ t: t0 + k * spb, dur: spb * 0.95, midi: root - 12 });
      } else {
        tl.cello.push({ t: t0, dur: span * spb, midi: root - 12 });
      }
      // Viola (bè hòa âm quãng 3/5 ở âm khu trung)
      const vMidi = third < 55 ? third + 12 : third;
      tl.viola.push({ t: t0, dur: span * spb, midi: vMidi });
      // Piano / Harpsichord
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

/** Phát hòa tấu 4 bè + metronome. Có thể bật/tắt từng nhạc cụ trong lúc phát. */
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
      violin: makeBus(mix.violin ? 1 : 0, -0.12),
      viola: makeBus(mix.viola ? 0.7 : 0, 0.18),
      piano: makeBus(mix.piano ? 0.88 : 0, -0.32),
      cello: makeBus(mix.cello ? 0.95 : 0, 0.35),
      click: makeBus(mix.click ? 0.6 : 0, 0),
    };
    this.buses = buses;
    const t0 = c.currentTime + 0.15;
    this.startAt = t0;
    for (const b of tl.beats) click(buses.click, t0 + b.t, b.accent, this.nodes);
    if (!mix.click) for (const b of tl.beats.slice(0, Math.round(tl.countIn / tl.spb))) click(buses.violin.context.destination, t0 + b.t, b.accent, this.nodes);
    for (const n of tl.violin) violin(buses.violin, midiToFreq(n.midi), t0 + n.t, n.dur * 0.97, { track: this.nodes });
    for (const n of tl.viola) viola(buses.viola, midiToFreq(n.midi), t0 + n.t, n.dur * 0.96, { track: this.nodes, gain: 0.75 });
    for (const n of tl.cello) cello(buses.cello, midiToFreq(n.midi), t0 + n.t, n.dur * 0.95, { track: this.nodes, gain: 0.9 });
    const keys = song.piano === "harpsichord" ? harpsichord : piano;
    for (const n of tl.piano) keys(buses.piano, midiToFreq(n.midi), t0 + n.t, n.dur, { track: this.nodes, gain: 0.8 });
    return tl;
  }

  setMix(mix: Mix) {
    if (!this.buses) return;
    const c = audio();
    const set = (k: keyof Mix, v: number) => this.buses![k].gain.setTargetAtTime(v, c.currentTime, 0.03);
    set("violin", mix.violin ? 1 : 0);
    set("viola", mix.viola ? 0.7 : 0);
    set("piano", mix.piano ? 0.88 : 0);
    set("cello", mix.cello ? 0.95 : 0);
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
export function playSpec(
  spec: string,
  bpm = 80,
  opts: { vibrato?: boolean; staccato?: boolean; pizzicato?: boolean; tremolo?: boolean; trill?: boolean; harmonic?: boolean } = {},
) {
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
  parseSeq(spec).forEach((ev, i) => {
    const dur = ev.beats * spb;
    if (ev.note) {
      const vib = opts.vibrato || i === vibIdx ? 0.009 : vibIdx >= 0 ? 0 : undefined;
      violin(bus, midiToFreq(noteToMidi(ev.note)), t0 + t, dur * 0.96, { staccato, pizzicato, tremolo, trill, harmonic, vibrato: vib, track });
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
