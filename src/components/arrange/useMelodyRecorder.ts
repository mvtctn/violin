"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { audio, click, getAudioLatency, makeBus, preloadEnsembleSamples } from "@/lib/audio/engine";

export const MAX_SECONDS = 90;
export type Take = { blob: Blob; clickOrigin: number | null };

function pickMime() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

/** Thu một giai điệu, có thể kèm máy đếm nhịp (đếm trước 1 ô). */
export function useMelodyRecorder(onDone: (take: Take) => void) {
  const [state, setState] = useState<"idle" | "starting" | "rec">("idle");
  const [secs, setSecs] = useState(0);
  const [level, setLevel] = useState(0);
  /** Phách đang đếm: âm = đếm trước. null = không dùng máy đếm nhịp. */
  const [beat, setBeat] = useState<number | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const rec = useRef<MediaRecorder | null>(null);
  const keep = useRef(false);
  const run = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(
    () => () => {
      run.current++;
      keep.current = false;
      if (rec.current?.state === "recording") rec.current.stop();
      cleanup.current();
    },
    [],
  );

  const stop = useCallback((save = true) => {
    keep.current = save;
    if (rec.current?.state === "recording") rec.current.stop();
  }, []);

  const start = useCallback(async (click4: { bpm: number; beats: number } | null) => {
    const id = ++run.current;
    setState("starting");
    setSecs(0);
    setBeat(null);
    let stream: MediaStream | null = null;
    try {
      const c = audio();
      if (click4) void preloadEnsembleSamples();
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (id !== run.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      await c.resume();
      const src = c.createMediaStreamSource(stream);
      const an = c.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      const mime = pickMime();
      const r = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 128000 } : undefined);
      rec.current = r;
      keep.current = true;
      const chunks: Blob[] = [];
      let origin: number | null = null;
      let meter = 0;
      let timer = 0;
      const bus = click4 ? makeBus(0.7, 0, undefined, 0) : null;
      const media = stream;
      cleanup.current = () => {
        clearInterval(meter);
        clearInterval(timer);
        media.getTracks().forEach((t) => t.stop());
        src.disconnect();
        bus?.disconnect();
        cleanup.current = () => {};
      };
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        cleanup.current();
        setState("idle");
        setLevel(0);
        setBeat(null);
        if (keep.current && chunks.length) done.current({ blob: new Blob(chunks, { type: (r.mimeType || "audio/webm").split(";")[0] }), clickOrigin: origin });
      };
      // Vài thiết bị không báo "start" khi micro chưa có dữ liệu: chờ tối đa 1,5 giây
      const started = new Promise<void>((ok) => {
        r.onstart = () => ok();
        setTimeout(ok, 1500);
      });
      r.start(250);
      await started;
      const t0 = c.currentTime;
      let grid = 0;
      let k = 0;
      if (click4 && bus) {
        const spb = 60 / click4.bpm;
        grid = t0 + 0.25;
        // Người chơi nghe tiếng gõ trễ hơn lúc lập lịch đúng bằng độ trễ phát của thiết bị
        origin = 0.25 + click4.beats * spb + getAudioLatency();
        timer = window.setInterval(() => {
          while (grid + k * spb < c.currentTime + 0.4) {
            click(bus, grid + k * spb, k % click4.beats === 0);
            k++;
          }
        }, 60);
      }
      const buf = new Float32Array(an.fftSize);
      const draw = () => {
        an.getFloatTimeDomainData(buf);
        let m = 0;
        for (const v of buf) m = Math.max(m, Math.abs(v));
        setLevel((l) => Math.max(m, l * 0.85));
        const el = c.currentTime - t0;
        const lead = origin ?? 0;
        setSecs(Math.max(0, el - lead));
        if (click4) setBeat(Math.max(0, Math.floor((c.currentTime - grid) / (60 / click4.bpm))) - click4.beats);
        if (el - lead >= MAX_SECONDS && r.state === "recording") r.stop();
      };
      draw();
      // Dùng hẹn giờ thay vì requestAnimationFrame: tab bị che vẫn phải dừng đúng giới hạn
      meter = window.setInterval(draw, 50);
      setState("rec");
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      cleanup.current();
      setState("idle");
      throw e;
    }
  }, []);

  return { state, secs, level, beat, start, stop };
}
