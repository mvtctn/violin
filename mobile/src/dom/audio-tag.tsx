import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { audio } from "@/lib/audio/engine";
import type { Props } from "./core";

type Handler = (e: unknown) => void;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Phần tử <audio> của web: tải tệp (kèm phiên đăng nhập), giải mã rồi phát qua Web Audio. */
class Player {
  private _src = "";
  private buf: AudioBuffer | null = null;
  private loading: Promise<AudioBuffer> | null = null;
  private node: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private from = 0;
  private startedAt = 0;
  private timer = 0;
  private on = new Map<string, Set<Handler>>();
  private _volume = 1;
  playbackRate = 1;
  loop = false;
  paused = true;
  ended = false;
  props: Props = {};
  constructor(private changed: () => void) {}

  addEventListener(k: string, f: Handler) {
    (this.on.get(k) ?? this.on.set(k, new Set()).get(k)!).add(f);
  }
  removeEventListener(k: string, f: Handler) {
    this.on.get(k)?.delete(f);
  }
  private fire(type: string) {
    const e = { type, target: this, currentTarget: this };
    const prop = { play: "onPlay", pause: "onPause", ended: "onEnded", timeupdate: "onTimeUpdate", loadedmetadata: "onLoadedMetadata", error: "onError" }[type];
    if (prop) (this.props[prop] as Handler | undefined)?.(e);
    this.on.get(type)?.forEach((f) => f(e));
    this.changed();
  }
  get src() {
    return this._src;
  }
  set src(v: string) {
    if (v === this._src) return;
    this.halt();
    this._src = v;
    this.buf = this.loading = null;
    this.from = 0;
    this.changed();
  }
  get duration() {
    return this.buf?.duration ?? NaN;
  }
  get volume() {
    return this._volume;
  }
  set volume(v: number) {
    this._volume = v;
    if (this.gain) this.gain.gain.value = v;
  }
  get currentTime() {
    return this.node ? Math.min(this.duration, this.from + Math.max(0, audio().currentTime - this.startedAt) * this.playbackRate) : this.from;
  }
  set currentTime(v: number) {
    const run = !!this.node;
    this.halt();
    this.from = Math.max(0, v);
    if (run) this.begin();
    this.changed();
  }
  private decode() {
    return (this.loading ??= (async () => {
      const r = await fetch(this._src);
      if (!r.ok) throw new Error("not_found");
      const b = await audio().decodeAudioData(await r.arrayBuffer());
      this.buf = b;
      this.fire("loadedmetadata");
      return b;
    })());
  }
  load() {}
  async play() {
    if (!this._src) return;
    this.paused = false;
    this.changed();
    const src = this._src;
    try {
      await this.decode();
    } catch (e) {
      this.loading = null;
      this.paused = true;
      this.fire("error");
      throw e;
    }
    if (this.paused || this._src !== src || this.node) return;
    if (this.from >= this.duration - 0.05) this.from = 0;
    this.begin();
    this.fire("play");
  }
  private begin() {
    const c = audio();
    const n = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = this._volume;
    n.buffer = this.buf;
    n.playbackRate.value = this.playbackRate;
    n.connect(g);
    g.connect(c.destination);
    this.startedAt = c.currentTime;
    this.node = n;
    this.gain = g;
    this.ended = false;
    n.start(0, this.from);
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (this.currentTime >= this.duration - 0.02) {
        if (this.loop) return (this.currentTime = 0);
        this.halt();
        this.from = 0;
        this.paused = this.ended = true;
        this.fire("ended");
      } else this.fire("timeupdate");
    }, 200) as unknown as number;
  }
  private halt() {
    clearInterval(this.timer);
    if (!this.node) return;
    this.from = this.currentTime;
    const n = this.node;
    this.node = null;
    try {
      n.stop();
      n.disconnect();
    } catch {
      /* đã dừng */
    }
  }
  pause() {
    if (this.paused) return;
    this.halt();
    this.paused = true;
    this.fire("pause");
  }
  removeAttribute(k: string) {
    if (k === "src") this.src = "";
  }
}

export function AudioPlayer({ p }: { p: Props }) {
  const [, tick] = useState(0);
  const alive = useRef(true);
  const el = useMemo(() => new Player(() => alive.current && tick((x) => x + 1)), []);
  el.props = p;
  el.loop = Boolean(p.loop);
  useImperativeHandle(p.ref as React.Ref<unknown>, () => el);
  useEffect(() => {
    if (typeof p.src === "string") el.src = p.src;
  }, [el, p.src]);
  useEffect(() => {
    alive.current = true;
    if (p.autoPlay) void el.play().catch(() => undefined);
    return () => {
      alive.current = false;
      el.pause();
    };
  }, [el]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p.controls) return null;
  const d = Number.isFinite(el.duration) ? el.duration : 0;
  return (
    <div className={`flex items-center gap-2 rounded-full bg-white/5 px-2 py-1 ${p.className ?? ""}`}>
      <button type="button" aria-label={el.paused ? "Phát / Play" : "Dừng / Pause"} onClick={() => (el.paused ? void el.play().catch(() => undefined) : el.pause())} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold text-ink">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d={el.paused ? "M8 5v14l11-7z" : "M7 5h4v14H7zM13 5h4v14h-4z"} />
        </svg>
      </button>
      <input type="range" min={0} max={d || 1} step={0.1} value={el.currentTime} aria-label="Vị trí / Position" onChange={(e) => (el.currentTime = Number(e.target.value))} className="min-w-0 flex-1" />
      <span className="shrink-0 text-xs text-muted tabular-nums">
        {clock(el.currentTime)}
        {d ? ` / ${clock(d)}` : ""}
      </span>
    </div>
  );
}
