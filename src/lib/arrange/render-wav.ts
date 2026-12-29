"use client";
/** Kết xuất bản phối ra WAV bằng chính bộ mẫu nhạc cụ của app (OfflineAudioContext, không cần máy chủ). */
import type { PartNote, Song } from "@/content/songs";
import { Bank, decodeSingle, loadReal, realNotes, type RealInst } from "@/lib/audio/bank";
import { encodeWav } from "@/lib/audio/mix-wav";
import { samplesFor } from "@/lib/audio/sample-notes";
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
  const keys = song.piano === "harpsichord" ? "harpsichord" : "piano";
  // Bộ mẫu harpsichord thu nhỏ hơn các bản thu thật khoảng 5 lần
  const tracks: { inst: RealInst | "harpsichord"; notes: PartNote[]; gain: number; pan: number; wet: number }[] = [
    { inst: "violin", notes: mix.violin ? violinNotes(song) : [], gain: 0.95, pan: -0.25, wet: 0.24 },
    { inst: "viola", notes: mix.viola ? parts.viola : [], gain: 0.6, pan: 0.15, wet: 0.24 },
    { inst: keys, notes: mix.piano ? parts.piano : [], gain: keys === "harpsichord" ? 4 : 0.5, pan: 0, wet: 0.18 },
    { inst: "cello", notes: mix.cello ? parts.cello : [], gain: 0.85, pan: 0.3, wet: 0.22 },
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
    const bus = off.createGain();
    bus.gain.value = t.gain;
    const pan = off.createStereoPanner();
    pan.pan.value = t.pan;
    bus.connect(pan).connect(master);
    const send = off.createGain();
    send.gain.value = t.wet;
    pan.connect(send).connect(verb);
    const { inst } = t;
    const bank = new Bank(off, bus, inst !== "piano" && inst !== "harpsichord");
    if (inst === "harpsichord") {
      const pack = await loadBank(inst);
      for (const m of new Set(t.notes.map((n) => n.m))) {
        const bytes = sampleBytes(pack, m);
        if (bytes) bank.notes.set(m, await decodeSingle(off, bytes, false));
      }
    } else {
      const need = samplesFor(realNotes(inst), t.notes.map((n) => n.m));
      await Promise.all(need.map(async (m) => bank.notes.set(m, await loadReal(off, inst, m, false))));
    }
    for (const n of t.notes) {
      bank.start({ note: n.m, time: n.s * spb, duration: n.d * spb * 0.98, velocity: n.v ?? 80 });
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
