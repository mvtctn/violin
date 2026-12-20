"use client";
/**
 * Sampler nhạc cụ thật gọn nhẹ (không dùng thư viện ngoài):
 * - Chọn định dạng .webm (Opus) hoặc .m4a (AAC cho Safari) qua canPlayType
 * - Tải lười (lazy) theo nhạc cụ + báo cáo tiến độ preload()
 * - Chọn mẫu gần nhất theo cao độ, đổi cao độ bằng playbackRate
 * - Crossfade 2 lớp lực (p/f), round-robin micro-detune/timing, và tiếng lông vĩ nhẹ đầu nốt violin
 */

export type InstrumentName = "violin" | "cello" | "piano" | "woodblock";
export type RoomId = "practice" | "hall" | "cathedral";

export type SampleEntry = {
  midi: number;
  note: string;
  dyn: "p" | "f";
  art: "sus" | "stac" | "pizz";
  key: string;
  dur: number;
  loopStart?: number;
  loopEnd?: number;
};

export type SampleManifest = {
  version: number;
  instruments: Record<InstrumentName, SampleEntry[]>;
  irs: { id: RoomId; nameVi: string; nameEn: string; dur: number }[];
};

export type PlaySampleOpts = {
  midi: number;
  time: number;
  duration: number;
  velocity?: number; // 0..1
  staccato?: boolean;
  pizzicato?: boolean;
  vibrato?: number;
  gain?: number;
};

let cachedExt: "webm" | "m4a" | null = null;
export function preferredAudioExt(): "webm" | "m4a" {
  if (cachedExt) return cachedExt;
  if (typeof document === "undefined") return "webm";
  const a = document.createElement("audio");
  const canOpus = a.canPlayType('audio/webm; codecs="opus"');
  cachedExt = canOpus === "probably" || canOpus === "maybe" ? "webm" : "m4a";
  return cachedExt;
}

export class Sampler {
  private ctx: AudioContext;
  private manifest: SampleManifest | null = null;
  private manifestPromise: Promise<SampleManifest | null> | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loadedInstruments = new Set<InstrumentName>();
  private loadingInstruments = new Map<InstrumentName, Promise<boolean>>();
  private irBuffers = new Map<RoomId, AudioBuffer>();
  private bowNoiseBuf: AudioBuffer | null = null;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  private getBowNoise(): AudioBuffer {
    if (this.bowNoiseBuf) return this.bowNoiseBuf;
    const len = Math.floor(this.ctx.sampleRate * 0.045);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env * 0.35;
    }
    this.bowNoiseBuf = buf;
    return buf;
  }

  async loadManifest(): Promise<SampleManifest | null> {
    if (this.manifest) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;
    this.manifestPromise = fetch("/samples/manifest.json")
      .then((r) => (r.ok ? (r.json() as Promise<SampleManifest>) : null))
      .then((m) => {
        this.manifest = m;
        return m;
      })
      .catch(() => null);
    return this.manifestPromise;
  }

  private async fetchAndDecode(url: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await this.ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  isReady(inst: InstrumentName): boolean {
    return this.loadedInstruments.has(inst);
  }

  async loadInstrument(inst: InstrumentName, onFile?: () => void): Promise<boolean> {
    if (this.loadedInstruments.has(inst)) return true;
    const existing = this.loadingInstruments.get(inst);
    if (existing) return existing;

    const task = (async () => {
      const m = await this.loadManifest();
      if (!m) return false;
      const entries = m.instruments[inst] ?? [];
      if (!entries.length) return false;
      const ext = preferredAudioExt();
      let okCount = 0;

      // Tải theo lô 6 file để không làm nghẽn mạng & giải mã âm thanh
      for (let i = 0; i < entries.length; i += 6) {
        const batch = entries.slice(i, i + 6);
        await Promise.all(
          batch.map(async (e) => {
            const cacheKey = `${inst}/${e.key}`;
            if (!this.buffers.has(cacheKey)) {
              const buf = await this.fetchAndDecode(`/samples/${inst}/${e.key}.${ext}`);
              if (buf) {
                this.buffers.set(cacheKey, buf);
                okCount++;
              }
            } else {
              okCount++;
            }
            onFile?.();
          }),
        );
      }

      if (okCount > 0) {
        this.loadedInstruments.add(inst);
        return true;
      }
      return false;
    })();

    this.loadingInstruments.set(inst, task);
    const res = await task;
    this.loadingInstruments.delete(inst);
    return res;
  }

  async preload(instruments: InstrumentName[], onProgress?: (pct: number) => void): Promise<boolean> {
    const m = await this.loadManifest();
    if (!m) {
      onProgress?.(0);
      return false;
    }
    const total = instruments.reduce((sum, inst) => sum + (m.instruments[inst]?.length ?? 0), 0);
    if (total === 0) {
      onProgress?.(100);
      return false;
    }
    let done = 0;
    onProgress?.(0);
    const results = await Promise.all(
      instruments.map((inst) =>
        this.loadInstrument(inst, () => {
          done++;
          onProgress?.(Math.min(100, Math.round((done / total) * 100)));
        }),
      ),
    );
    return results.some(Boolean);
  }

  async loadIR(room: RoomId): Promise<AudioBuffer | null> {
    const hit = this.irBuffers.get(room);
    if (hit) return hit;
    const ext = preferredAudioExt();
    const buf = await this.fetchAndDecode(`/samples/ir/${room}.${ext}`);
    if (buf) this.irBuffers.set(room, buf);
    return buf;
  }

  /** Phát click metronome bằng mẫu woodblock thật, lọc ấm nhẹ để không chói tai. */
  playWoodblock(dest: AudioNode, accent: boolean, time: number): (() => void) | null {
    if (!this.loadedInstruments.has("woodblock")) return null;
    const buf = this.buffers.get(`woodblock/${accent ? "accent" : "normal"}`);
    if (!buf) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.value = accent ? 0.48 : 0.32;
    src.connect(lp).connect(g).connect(dest);
    src.start(time);
    return () => {
      try {
        src.stop();
      } catch {
        /* đã dừng */
      }
    };
  }

  private pickNearest(entries: SampleEntry[], midi: number, art: "sus" | "stac" | "pizz", dyn: "p" | "f"): SampleEntry | null {
    const pool = entries.filter((e) => e.art === art && e.dyn === dyn);
    const list = pool.length ? pool : entries.filter((e) => e.art === art);
    const finalPool = list.length ? list : entries;
    if (!finalPool.length) return null;
    let best = finalPool[0];
    let bestDist = Math.abs(best.midi - midi);
    for (const e of finalPool) {
      const d = Math.abs(e.midi - midi);
      if (d < bestDist) {
        best = e;
        bestDist = d;
      }
    }
    return best;
  }

  /** Phát một nốt nhạc cụ thật với crossfade p/f, envelope mượt và round-robin nhẹ. */
  playNote(inst: "violin" | "cello" | "piano", dest: AudioNode, opts: PlaySampleOpts): (() => void) | null {
    if (!this.loadedInstruments.has(inst) || !this.manifest) return null;
    const entries = this.manifest.instruments[inst];
    if (!entries?.length) return null;

    const art: "sus" | "stac" | "pizz" = opts.pizzicato ? "pizz" : opts.staccato ? "stac" : "sus";
    const vel = Math.max(0.05, Math.min(1, opts.velocity ?? 0.72));
    const entryP = this.pickNearest(entries, opts.midi, art, "p");
    const entryF = this.pickNearest(entries, opts.midi, art, "f");
    if (!entryP && !entryF) return null;

    // Micro-humanize để nốt lặp không bị "máy"
    const t = opts.time + (Math.random() - 0.5) * 0.006;
    const detuneCents = (Math.random() - 0.5) * 5;
    const len = opts.staccato ? Math.min(opts.duration, 0.24) : opts.duration;
    const atk = inst === "piano" ? 0.004 : opts.staccato ? 0.012 : inst === "cello" ? 0.055 : 0.04;
    const rel = inst === "piano" ? 0.28 : opts.staccato ? 0.08 : 0.16;
    const amp = (opts.gain ?? 1) * (0.5 + vel * 0.5);

    const stoppers: (() => void)[] = [];
    const spawnLayer = (entry: SampleEntry, layerGain: number) => {
      const buf = this.buffers.get(`${inst}/${entry.key}`);
      if (!buf || layerGain <= 0.02) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.pow(2, (opts.midi - entry.midi) / 12);
      src.detune.value = detuneCents;

      // Hỗ trợ loop cho nốt kéo dài ở violin/cello nếu mẫu có loopStart/loopEnd
      if (art === "sus" && entry.loopStart && entry.loopEnd && len > entry.dur * 0.85) {
        src.loop = true;
        src.loopStart = entry.loopStart;
        src.loopEnd = Math.min(entry.loopEnd, buf.duration - 0.05);
      }

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp * layerGain, t + atk);
      g.gain.setValueAtTime(amp * layerGain, Math.max(t + atk, t + len));
      g.gain.linearRampToValueAtTime(0.0001, t + len + rel);

      // Violin: nốt dài mở dần từ sáng nhẹ sang ấm có vibrato bằng filter chuyển mượt
      if (inst === "violin" && art === "sus" && len > 0.45 && opts.vibrato !== 0) {
        const lp = this.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(2400, t);
        lp.frequency.linearRampToValueAtTime(5200, t + Math.min(0.45, len * 0.5));
        src.connect(lp).connect(g).connect(dest);
      } else {
        src.connect(g).connect(dest);
      }

      src.start(t);
      src.stop(t + len + rel + 0.04);
      stoppers.push(() => {
        try {
          g.gain.cancelScheduledValues(this.ctx.currentTime);
          g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.025);
          src.stop(this.ctx.currentTime + 0.09);
        } catch {
          /* đã dừng */
        }
      });
    };

    if (entryP && entryF && entryP.key !== entryF.key) {
      // Crossfade 2 lớp lực p/f theo velocity
      const fMix = Math.max(0, Math.min(1, (vel - 0.25) / 0.6));
      spawnLayer(entryP, 1 - fMix);
      spawnLayer(entryF, fMix);
    } else {
      const single = entryF ?? entryP;
      if (single) spawnLayer(single, 1);
    }

    // Violin: trộn rất nhẹ tiếng lông vĩ ở đầu nốt kéo
    if (inst === "violin" && art === "sus") {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getBowNoise();
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 3100;
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.value = 0.035 * amp;
      noise.connect(bp).connect(ng).connect(dest);
      noise.start(t);
      stoppers.push(() => {
        try {
          noise.stop();
        } catch {
          /* đã dừng */
        }
      });
    }

    return stoppers.length
      ? () => {
          for (const fn of stoppers) fn();
        }
      : null;
  }
}
