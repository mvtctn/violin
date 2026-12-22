"use client";
/**
 * Multitrack OfflineAudioContext renderer (16/24-bit WAV 48 kHz, stems, HPF, 3-band EQ,
 * compressor, convolution reverb send, -1 dBFS limiter, and optional -16 LUFS normalize).
 */
import { audio } from "./engine";
import { applyNoiseGate, dbToLinear, encodePcmWav, estimateLufs, peakNormalizeGain } from "@/lib/ensemble-dsp";
import type { ClipItem, PartMixSettings, ProjectMix } from "@/components/remote-ensemble/types";

export async function renderStudioMixToWav(opts: {
  projectId: string;
  clips: ClipItem[];
  partMix: Record<string, PartMixSettings>;
  master: ProjectMix;
  bitDepth?: 16 | 24;
  sampleRate?: number;
  soloPartId?: string | null;
}): Promise<{ blob: Blob; durationMs: number; lufs: number }> {
  const sr = opts.sampleRate ?? 48000;
  const activeAnySolo = Object.values(opts.partMix).some((p) => p.solo);
  const activeClips = opts.clips.filter((c) => {
    if (c.muted) return false;
    if (opts.soloPartId) return c.part_id === opts.soloPartId;
    const pm = opts.partMix[c.part_id];
    if (pm?.muted) return false;
    if (activeAnySolo && !pm?.solo) return false;
    return true;
  });
  if (!activeClips.length) throw new Error("no_active_clips");

  const tmpCtx = audio();
  const bufCache = new Map<string, AudioBuffer>();
  const uniqueTakes = [...new Set(activeClips.map((c) => c.take_id))];
  for (const tid of uniqueTakes) {
    const res = await fetch(`/api/remote-ensemble/${opts.projectId}/takes/${tid}/audio`);
    if (!res.ok) continue;
    const ab = await res.arrayBuffer();
    try {
      bufCache.set(tid, await tmpCtx.decodeAudioData(ab));
    } catch {
      /* skip undecodable */
    }
  }

  let irBuf: AudioBuffer | null = null;
  const irFile =
    opts.master.masterRoom === "practice"
      ? "/samples/ir/practice.m4a"
      : opts.master.masterRoom === "cathedral"
        ? "/samples/ir/cathedral.m4a"
        : "/samples/ir/hall.m4a";
  if (opts.master.masterReverb > 0) {
    try {
      const r = await fetch(irFile);
      if (r.ok) irBuf = await tmpCtx.decodeAudioData(await r.arrayBuffer());
    } catch {
      /* ignore missing IR */
    }
  }

  const playable = activeClips.filter((c) => bufCache.has(c.take_id));
  if (!playable.length) throw new Error("no_decoded_takes");

  const maxEndSec = Math.max(...playable.map((c) => (c.start_ms + Math.max(0, c.out_ms - c.in_ms)) / 1000)) + 1.5;
  const off = new OfflineAudioContext(2, Math.ceil(maxEndSec * sr), sr);

  const limiter = off.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 18;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.08;

  const masterGain = off.createGain();
  masterGain.gain.value = opts.master.masterGain ?? 1;
  masterGain.connect(limiter).connect(off.destination);

  let revIn: GainNode | null = null;
  if (irBuf) {
    const conv = off.createConvolver();
    conv.buffer = irBuf;
    revIn = off.createGain();
    revIn.gain.value = opts.master.masterReverb;
    revIn.connect(conv).connect(masterGain);
  }

  for (const clip of playable) {
    const buf = bufCache.get(clip.take_id)!;
    const pm = opts.partMix[clip.part_id] ?? {
      gain: 0.9,
      pan: 0,
      muted: false,
      solo: false,
      hpfHz: 80,
      eqLowDb: 0,
      eqMidDb: 0,
      eqHighDb: 0,
      compPreset: "gentle" as const,
      reverbSend: 0.2,
      gateThresholdDb: -70,
    };

    let clipBuf = buf;
    if (typeof pm.gateThresholdDb === "number" && pm.gateThresholdDb > -65) {
      const gated = off.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
      for (let ch = 0; ch < buf.numberOfChannels; ch++) {
        const res = applyNoiseGate(buf.getChannelData(ch), buf.sampleRate, pm.gateThresholdDb);
        gated.copyToChannel(res as unknown as Float32Array<ArrayBuffer>, ch);
      }
      clipBuf = gated;
    }

    const src = off.createBufferSource();
    src.buffer = clipBuf;

    const hpf = off.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = Math.max(40, Math.min(200, pm.hpfHz || 80));

    const eqL = off.createBiquadFilter();
    eqL.type = "lowshelf";
    eqL.frequency.value = 220;
    eqL.gain.value = pm.eqLowDb;

    const eqM = off.createBiquadFilter();
    eqM.type = "peaking";
    eqM.frequency.value = 2800;
    eqM.Q.value = 1.4;
    eqM.gain.value = pm.eqMidDb;

    const eqH = off.createBiquadFilter();
    eqH.type = "highshelf";
    eqH.frequency.value = 5500;
    eqH.gain.value = pm.eqHighDb;

    let tail: AudioNode = eqH;
    src.connect(hpf).connect(eqL).connect(eqM).connect(eqH);

    if (pm.compPreset !== "off") {
      const comp = off.createDynamicsCompressor();
      comp.threshold.value = pm.compPreset === "firm" ? -24 : -18;
      comp.ratio.value = pm.compPreset === "firm" ? 5 : 2.5;
      comp.attack.value = 0.01;
      comp.release.value = 0.14;
      tail.connect(comp);
      tail = comp;
    }

    const startSec = Math.max(0, clip.start_ms / 1000);
    const inSec = Math.max(0, Math.min(buf.duration - 0.05, clip.in_ms / 1000));
    const durSec = Math.max(0.05, Math.min(buf.duration - inSec, (clip.out_ms - clip.in_ms) / 1000));
    const gainLin = pm.gain * dbToLinear(clip.gain_db);
    const fadeIn = Math.min(durSec / 2, Math.max(0.01, clip.fade_in_ms / 1000));
    const fadeOut = Math.min(durSec / 2, Math.max(0.01, clip.fade_out_ms / 1000));

    const clipGain = off.createGain();
    clipGain.gain.setValueAtTime(0.0001, startSec);
    clipGain.gain.linearRampToValueAtTime(gainLin, startSec + fadeIn);
    clipGain.gain.setValueAtTime(gainLin, Math.max(startSec + fadeIn, startSec + durSec - fadeOut));
    clipGain.gain.linearRampToValueAtTime(0.0001, startSec + durSec);

    const pan = off.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, pm.pan));

    tail.connect(clipGain).connect(pan);
    pan.connect(masterGain);

    if (revIn && pm.reverbSend > 0) {
      const sendG = off.createGain();
      sendG.gain.value = pm.reverbSend;
      pan.connect(sendG).connect(revIn);
    }

    src.start(startSec, inSec, durSec);
  }

  const rendered = await off.startRendering();
  const chL = new Float32Array(rendered.getChannelData(0));
  const chR = new Float32Array(rendered.getChannelData(1));
  const rawLufs = estimateLufs([chL, chR], sr);

  let mult = 1;
  if (opts.master.normalizeLufs && rawLufs > -60) {
    const targetMult = dbToLinear(-16 - rawLufs);
    const ceilingMult = peakNormalizeGain([chL, chR], -1);
    mult = Math.min(targetMult, ceilingMult);
  } else {
    mult = Math.min(1, peakNormalizeGain([chL, chR], -1));
  }

  if (Math.abs(mult - 1) > 0.01) {
    for (let i = 0; i < chL.length; i++) {
      chL[i] = Math.max(-1, Math.min(1, chL[i] * mult));
      chR[i] = Math.max(-1, Math.min(1, chR[i] * mult));
    }
  }

  const wavAb = encodePcmWav([chL, chR], sr, opts.bitDepth ?? 16);
  const blob = new Blob([wavAb], { type: "audio/wav" });
  return { blob, durationMs: Math.round(rendered.duration * 1000), lufs: estimateLufs([chL, chR], sr) };
}
