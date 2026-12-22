"use client";
/**
 * Trộn nhiều bè âm thanh trên trình duyệt bằng OfflineAudioContext + vang phòng hòa nhạc (OpenAIR IR)
 * và xuất file WAV 16-bit PCM để tải về.
 */
export type MixTrackSpec = {
  url: string;
  gain: number; // 0..1.5
  pan: number; // -1..1
  offsetMs: number; // -500..500
};

export function encodeWav(buffer: AudioBuffer): Blob {
  const numCh = buffer.numberOfChannels;
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const dataSize = len * numCh * 2;
  const ab = new ArrayBuffer(44 + dataSize);
  const view = new DataView(ab);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const chs = Array.from({ length: numCh }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < numCh; c++) {
      const sample = Math.max(-1, Math.min(1, chs[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

export async function mixTracksToWav(tracks: MixTrackSpec[], reverbMix = 0.22): Promise<Blob> {
  const tmpCtx = new AudioContext();
  const decoded: { buf: AudioBuffer; spec: MixTrackSpec }[] = [];
  for (const spec of tracks) {
    const res = await fetch(spec.url);
    if (!res.ok) continue;
    const arr = await res.arrayBuffer();
    const buf = await tmpCtx.decodeAudioData(arr);
    decoded.push({ buf, spec });
  }
  if (!decoded.length) {
    void tmpCtx.close();
    throw new Error("No tracks available to mix");
  }

  let irBuf: AudioBuffer | null = null;
  if (reverbMix > 0) {
    try {
      const irRes = await fetch("/samples/ir/hall.m4a");
      if (irRes.ok) irBuf = await tmpCtx.decodeAudioData(await irRes.arrayBuffer());
    } catch {}
  }
  const sr = 44100;
  const maxDur = Math.max(...decoded.map((d) => d.buf.duration + Math.max(0, d.spec.offsetMs / 1000))) + 1.5;
  void tmpCtx.close();

  const off = new OfflineAudioContext(2, Math.ceil(maxDur * sr), sr);
  const master = off.createGain();
  master.gain.value = 0.85;
  master.connect(off.destination);

  let revIn: GainNode | null = null;
  if (irBuf) {
    const conv = off.createConvolver();
    conv.buffer = irBuf;
    revIn = off.createGain();
    revIn.gain.value = reverbMix;
    revIn.connect(conv).connect(master);
  }

  for (const { buf, spec } of decoded) {
    const src = off.createBufferSource();
    src.buffer = buf;
    const g = off.createGain();
    g.gain.value = spec.gain;
    const p = off.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, spec.pan));
    src.connect(g).connect(p);
    p.connect(master);
    if (revIn) p.connect(revIn);

    const offSec = spec.offsetMs / 1000;
    if (offSec >= 0) src.start(offSec);
    else src.start(0, Math.min(buf.duration - 0.05, -offSec));
  }

  const rendered = await off.startRendering();
  return encodeWav(rendered);
}
