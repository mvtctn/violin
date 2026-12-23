import { analyzeSamples, type Target } from "./analyze-core";

type Job = { samples: Float32Array; sampleRate: number; targets: Target[]; bpm: number; a4: number };

self.onmessage = async (e: MessageEvent<Job>) => {
  const { samples, sampleRate, targets, bpm, a4 } = e.data;
  self.postMessage(await analyzeSamples(samples, sampleRate, targets, bpm, a4));
};
