"use client";
/** Phân tích bản ghi âm hoàn toàn trên trình duyệt, trong Web Worker để bản thu dài không làm đứng giao diện. */
import { noteToMidi, parseSeq } from "@/lib/music";
import type { Song } from "@/content/songs";
import { analyzeSamples, type AnalysisReport, type Target } from "./analyze-core";
import { decodeClip } from "@/lib/arrange/listen";
import { getA4 } from "./tuning";

export type { AnalysisReport, NoteAnalysis, PitchFrame } from "./analyze-core";

function songTargets(song: Song): Target[] {
  const out: Target[] = [];
  const spb = 60 / song.bpm;
  let t = 0;
  for (const m of song.measures) {
    for (const ev of parseSeq(m.n)) {
      if (ev.note) out.push({ note: ev.note, midi: noteToMidi(ev.note), start: t, dur: ev.beats * spb });
      t += ev.beats * spb;
    }
  }
  return out;
}

export async function analyzeAudioBlob(blob: Blob, opts: { song?: Song } = {}): Promise<AnalysisReport> {
  // 22 kHz một kênh: đủ cho bộ dò cao độ và nhẹ hơn hẳn với bản thu dài
  const clip = await decodeClip(blob);
  if (!clip) throw new Error("decode_failed");
  const targets = opts.song ? songTargets(opts.song) : [];
  const job = { samples: clip.samples, sampleRate: clip.sampleRate, targets, bpm: opts.song?.bpm ?? 80, a4: getA4() };
  try {
    return await inWorker(job);
  } catch {
    return analyzeSamples(job.samples, job.sampleRate, targets, job.bpm, job.a4); // trình duyệt không chạy được worker
  }
}

function inWorker(job: { samples: Float32Array; sampleRate: number; targets: Target[]; bpm: number; a4: number }): Promise<AnalysisReport> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("./analyze.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<AnalysisReport>) => {
      w.terminate();
      resolve(e.data);
    };
    w.onerror = () => {
      w.terminate();
      reject(new Error("worker_failed"));
    };
    w.postMessage(job);
  });
}
