"use client";
/** Kết xuất bản phối ra WAV bằng chính bộ mẫu nhạc cụ của app (OfflineAudioContext, không cần máy chủ). */
import type { PartNote, Song } from "@/content/songs";
import { encodeWav } from "@/lib/audio/mix-wav";
import { violinNotes } from "./export";

const NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const noteKey = (m: number) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const banks = new Map<string, Promise<string>>();

function loadBank(inst: string): Promise<string> {
  const hit = banks.get(inst);
  if (hit) return hit;
  const p = (async () => {
    const res = await fetch(`/samples/fluidr3/${inst}-mp3.js.gz`);
    if (!res.ok) throw new Error("samples_unavailable");
    const buf = await res.arrayBuffer();
    const head = new Uint8Array(buf, 0, 2);
    // Máy chủ có thể đã tự giải nén (Content-Encoding: gzip)
    if (head[0] !== 0x1f || head[1] !== 0x8b) return new TextDecoder().decode(buf);
    if (typeof DecompressionStream === "undefined") {
      const { gunzipSync } = await import("three/examples/jsm/libs/fflate.module.js");
      return new TextDecoder().decode(gunzipSync(new Uint8Array(buf)));
    }
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  })();
  banks.set(inst, p);
  p.catch(() => banks.delete(inst));
  return p;
}

function sampleBytes(bank: string, m: number): ArrayBuffer | null {
  const tag = `"${noteKey(m)}": "data:audio/mp3;base64,`;
  const i = bank.indexOf(tag);
  if (i < 0) return null;
  const a = i + tag.length;
  const bin = atob(bank.slice(a, bank.indexOf('"', a)));
  const out = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) out[k] = bin.charCodeAt(k);
  return out.buffer;
}

export type WavMix = { violin: boolean; viola: boolean; piano: boolean; cello: boolean };

export async function renderArrangementWav(song: Song, bpm: number, mix: WavMix, onProgress?: (p: number) => void): Promise<Blob> {
  const sr = 44100;
  const spb = 60 / bpm;
  const total = song.measures.length * song.beatsPerBar * spb;
  const off = new OfflineAudioContext(2, Math.ceil((total + 2.2) * sr), sr);
  const parts = song.parts ?? { viola: [], piano: [], cello: [] };
  const keys = song.piano === "harpsichord" ? "harpsichord" : "acoustic_grand_piano";
  const tracks: { inst: string; notes: PartNote[]; gain: number; pan: number; wet: number; atk: number; rel: number }[] = [
    { inst: "violin", notes: mix.violin ? violinNotes(song) : [], gain: 0.95, pan: -0.25, wet: 0.24, atk: 0.03, rel: 0.16 },
    { inst: "viola", notes: mix.viola ? parts.viola : [], gain: 0.6, pan: 0.15, wet: 0.24, atk: 0.05, rel: 0.18 },
    { inst: keys, notes: mix.piano ? parts.piano : [], gain: 0.8, pan: 0, wet: 0.18, atk: 0.003, rel: 0.3 },
    { inst: "cello", notes: mix.cello ? parts.cello : [], gain: 0.85, pan: 0.3, wet: 0.22, atk: 0.04, rel: 0.18 },
  ];

  const master = off.createGain();
  master.connect(off.destination);
  const verb = off.createGain();
  try {
    for (const ext of ["webm", "m4a"]) {
      const res = await fetch(`/samples/ir/hall.${ext}`);
      if (!res.ok) continue;
      const ir = await off.decodeAudioData(await res.arrayBuffer()).catch(() => null);
      if (!ir) continue;
      const conv = off.createConvolver();
      conv.buffer = ir;
      verb.connect(conv).connect(master);
      break;
    }
  } catch {
    /* không có vang vẫn xuất được */
  }

  const active = tracks.filter((t) => t.notes.length);
  let done = 0;
  for (const t of active) {
    const bank = await loadBank(t.inst);
    const bufs = new Map<number, AudioBuffer>();
    for (const m of new Set(t.notes.map((n) => n.m))) {
      const bytes = sampleBytes(bank, m);
      if (bytes) bufs.set(m, await off.decodeAudioData(bytes));
    }
    const bus = off.createGain();
    bus.gain.value = t.gain;
    const pan = off.createStereoPanner();
    pan.pan.value = t.pan;
    bus.connect(pan).connect(master);
    const send = off.createGain();
    send.gain.value = t.wet;
    pan.connect(send).connect(verb);
    for (const n of t.notes) {
      const buf = bufs.get(n.m);
      if (!buf) continue;
      const at = n.s * spb;
      const len = Math.min(n.d * spb * 0.98, buf.duration - 0.05);
      const amp = ((n.v ?? 80) / 100) ** 1.4;
      const src = off.createBufferSource();
      src.buffer = buf;
      const g = off.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(amp, at + t.atk);
      g.gain.setValueAtTime(amp, at + Math.max(t.atk, len));
      g.gain.linearRampToValueAtTime(0, at + Math.max(t.atk, len) + t.rel);
      src.connect(g).connect(bus);
      src.start(at);
      src.stop(at + len + t.rel + 0.02);
    }
    onProgress?.((++done / (active.length + 1)) * 0.9);
  }
  const out = await off.startRendering();
  // Chuẩn hóa đỉnh về khoảng -1 dBFS để không vỡ tiếng và không quá nhỏ
  let peak = 0;
  for (let c = 0; c < out.numberOfChannels; c++) for (const v of out.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) {
    const k = 0.89 / peak;
    for (let c = 0; c < out.numberOfChannels; c++) {
      const d = out.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] *= k;
    }
  }
  onProgress?.(1);
  return encodeWav(out);
}
