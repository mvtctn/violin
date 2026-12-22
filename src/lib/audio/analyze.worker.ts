import { analyzeSamples, type Target } from "./analyze-core";

type Job = { samples: Float32Array; sampleRate: number; targets: Target[]; bpm: number };

self.onmessage = (e: MessageEvent<Job>) => {
  const { samples, sampleRate, targets, bpm } = e.data;
  self.postMessage(analyzeSamples(samples, sampleRate, targets, bpm));
};
