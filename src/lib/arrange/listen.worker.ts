import { listen, TranscribeError } from "./transcribe";

type Job = { samples: Float32Array; sampleRate: number; clickOrigin: number | null };

self.onmessage = async (e: MessageEvent<Job>) => {
  const { samples, sampleRate, clickOrigin } = e.data;
  try {
    const heard = await listen(samples, sampleRate, { clickOrigin, onProgress: (progress) => self.postMessage({ progress }) });
    self.postMessage({ heard });
  } catch (err) {
    self.postMessage({ error: err instanceof TranscribeError ? err.code : "failed" });
  }
};
