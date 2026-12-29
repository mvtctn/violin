"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointer } from "react";
import { useLang } from "@/lib/i18n-client";
import { audio, playSpec } from "@/lib/audio/engine";
import { demoText, guideName, TXT } from "./technique/demo-text";
import { demoOf, type DemoId, type ViewId } from "./technique/demos";
import type { TechId } from "./technique/motion";
import type { Anchor, TechniqueStage } from "./technique/stage";

export type { DemoId, TechId };

const VIEWS: ViewId[] = ["bow", "left", "body"];

const STRIP = { w: 600, h: 74, pad: 14 };

/** Dải cao độ: vị trí dọc là nốt đang nghe, bề dày là độ to. */
function pitchRibbon(tech: DemoId) {
  const { guides, len, pose } = demoOf(tech);
  if (!guides.length) return null;
  let lo = Math.min(...guides), hi = Math.max(...guides);
  if (hi - lo < 1.6) {
    lo -= 0.9;
    hi += 0.7;
  }
  const y = (p: number) => STRIP.pad + (1 - (p - lo) / (hi - lo)) * (STRIP.h - STRIP.pad * 2);
  const n = 1100;
  const top: string[] = [], bottom: string[] = [];
  for (let i = 0; i <= n; i++) {
    const q = pose((Math.min(i, n - 0.01) / n) * len);
    const x = ((i / n) * STRIP.w).toFixed(1);
    const h = q.level * 3.4 + 0.15;
    top.push(`${x},${(y(q.pitch) - h).toFixed(1)}`);
    bottom.push(`${x},${(y(q.pitch) + h).toFixed(1)}`);
  }
  return { d: `M${top.join("L")}L${bottom.reverse().join("L")}Z`, y };
}

export function TechniqueAnim({ tech }: { tech: DemoId }) {
  const lang = useLang();
  const l = TXT[lang];
  const demo = demoOf(tech);
  const text = useMemo(() => demoText(tech, lang), [tech, lang]);
  const [picked, setPicked] = useState<{ tech: DemoId; view: ViewId } | null>(null);
  // Đổi kỹ thuật thì về lại góc máy phù hợp nhất
  const view = picked?.tech === tech ? picked.view : demo.home;
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [cue, setCue] = useState(0);
  const [sound, setSound] = useState(false);
  const mute = useRef<() => void>(() => {});

  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const small = useRef<Partial<Record<ViewId, HTMLCanvasElement | null>>>({});
  const label = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const stage = useRef<TechniqueStage | null>(null);
  const ribbon = useMemo(() => pitchRibbon(tech), [tech]);
  const live = useRef({ tech, view, playing, slow });

  const point = text.point(view, cue);

  useEffect(() => {
    let gone = false;
    let tidy = () => {};
    // Dựng cảnh 3D tốn vài trăm mili giây: chờ người học cuộn tới rồi mới làm
    const near = new Promise<void>((seen) => {
      const io = new IntersectionObserver((es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        io.disconnect();
        seen();
      }, { rootMargin: "160px" });
      if (box.current) io.observe(box.current);
      tidy = () => io.disconnect();
    });
    near
      .then(() => import("./technique/stage"))
      .then(async ({ TechniqueStage }) => {
        // Ứng dụng di động mở ngữ cảnh 3D không đồng bộ; trình duyệt thì có ngay
        await (canvas.current as { ready?: Promise<void> } | null)?.ready;
        if (gone || !canvas.current || !box.current) return;
        const s = new TechniqueStage(canvas.current);
        stage.current = s;
        const now = live.current;
        s.tech = now.tech;
        s.view = now.view;
        s.rate = now.slow ? 0.5 : 1;
        // Người dùng chọn giảm chuyển động: đứng ở một khung hình rõ ý, bấm chạy khi muốn
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          s.seek(demoOf(now.tech).cues[1] + 0.2);
          s.playing = false;
          setPlaying(false);
        } else s.playing = now.playing;
        s.thumbs = VIEWS.flatMap((v) => (small.current[v] ? [{ view: v, canvas: small.current[v] }] : []));
        const fit = () => {
          const r = box.current?.getBoundingClientRect();
          if (!r?.width) return;
          const d = Math.min(window.devicePixelRatio || 1, 2);
          for (const t of s.thumbs) {
            const q = t.canvas.getBoundingClientRect();
            t.canvas.width = Math.round(q.width * d);
            t.canvas.height = Math.round(q.height * d);
          }
          s.resize(Math.round(r.width), Math.round(r.height));
        };
        s.onFrame = (time: number, anchors: Anchor[]) => {
          const d = demoOf(s.tech);
          const k = time / d.len;
          if (head.current) head.current.style.left = `${k * 100}%`;
          if (range.current) range.current.value = String(k);
          setCue(d.cue(time));
          // Các bước vỡ lòng: nhãn luôn đi theo vòng sáng
          const a = anchors[s.view === "body" || d.pinned ? 1 : 0];
          const el = label.current;
          if (el) {
            const w = box.current?.clientWidth ?? 0;
            const half = el.offsetWidth / 2 + 8;
            const x = Math.max(half, Math.min(w - half, a.x));
            el.style.transform = `translateX(${x}px) translateX(-50%)`;
            el.style.opacity = a.show ? "1" : "0";
          }
          if (pin.current) {
            // Đường dẫn thẳng đứng từ nhãn xuống đúng chỗ đang nói tới
            pin.current.style.transform = `translateX(${a.x}px)`;
            pin.current.style.height = `${Math.max(0, a.y - 40)}px`;
            pin.current.style.opacity = a.show ? "1" : "0";
          }
        };
        fit();
        s.start();
        setStatus("ready");
        const ro = new ResizeObserver(fit);
        ro.observe(box.current);
        const io = new IntersectionObserver(([e]) => (s.visible = e.isIntersecting));
        io.observe(box.current);
        tidy = () => {
          ro.disconnect();
          io.disconnect();
          s.dispose();
          stage.current = null;
        };
      })
      .catch(() => {
        if (!gone) setStatus("failed");
      });
    return () => {
      gone = true;
      mute.current();
      tidy();
    };
  }, []);

  useEffect(() => {
    live.current = { tech, view, playing, slow };
    const s = stage.current;
    if (!s) return;
    s.setTech(tech);
    s.view = view;
    s.playing = playing;
    s.rate = slow ? 0.5 : 1;
  }, [tech, view, playing, slow]);

  // Đổi bài, đổi tốc độ hay tạm dừng thì tắt tiếng
  useEffect(() => () => mute.current(), [tech, slow]);

  /** Phát tiếng đàn và cho hoạt hình chạy theo đồng hồ âm thanh. */
  function hear() {
    const s = stage.current;
    const m = demo.melody;
    if (!s || !m) return;
    mute.current();
    const rate = slow ? 0.5 : 1;
    const c = audio();
    const wait = 0.6;
    const from = c.currentTime + 0.08 + wait;
    const voices = m.segments.flatMap((q, i) => {
      const delay = wait + (m.starts[i] - m.lead) / rate;
      const end = m.starts[i + 1] ?? m.end;
      const beats = ((end - m.starts[i]) * m.bpm) / 60;
      const tune = playSpec(q.seq, m.bpm * rate, { staccato: !!q.stroke, delay });
      return q.drone ? [tune, playSpec(`${q.drone}:${beats}`, m.bpm * rate, { delay })] : [tune];
    });
    const hush = () => {
      voices.forEach((v) => v.stop());
      s.follow = null;
      mute.current = () => {};
      setSound(false);
    };
    mute.current = hush;
    s.follow = () => {
      const t = m.lead + (c.currentTime - from) * rate;
      if (t < m.end + 0.5) return Math.max(0, t);
      hush();
      return null;
    };
    setPlaying(true);
    setSound(true);
  }

  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const move = (e: RPointer) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    stage.current?.drag(e.clientX - d.x, e.clientY - d.y);
    drag.current = { id: d.id, x: e.clientX, y: e.clientY };
  };
  const drop = () => {
    drag.current = null;
    stage.current?.release();
  };

  if (status === "failed") return <p className="rounded-xl bg-white/5 p-4 text-sm text-cream/85">{l.failed}</p>;

  const { cues } = text;
  const note = text.notes[view];

  const seek = (className: string) => (
    <input
      ref={range}
      type="range"
      min={0}
      max={0.999}
      step={0.001}
      defaultValue={0}
      aria-label={l.seek}
      onChange={(e) => {
        const k = Number(e.target.value);
        mute.current();
        stage.current?.seek(k * demo.len);
      }}
      className={className}
    />
  );

  return (
    <div className="space-y-3">
      <div
        ref={box}
        data-dark-stage="true"
        className="relative aspect-[4/3] w-full touch-pan-y overflow-hidden rounded-2xl bg-[#110c16] ring-1 ring-white/10 select-none sm:aspect-[16/10]"
      >
        <canvas
          ref={canvas}
          data-gl
          role="img"
          aria-label={`${l.stage}: ${text.views[view]}. ${note}`}
          title={l.drag}
          className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={move}
          onPointerUp={drop}
          onPointerCancel={drop}
        />
        {status === "loading" && <div className="absolute inset-0 grid place-items-center text-sm text-cream/70">{l.loading}</div>}
        <div ref={pin} className={`pointer-events-none absolute top-10 left-0 w-px bg-gold/80 ${status === "ready" && point ? "" : "hidden"}`}>
          <span className="absolute -bottom-1 -left-1 h-2 w-2 rounded-full bg-gold ring-2 ring-black/50" />
        </div>
        <div
          ref={label}
          className={`pointer-events-none absolute top-3 left-0 rounded-full bg-[#110c16]/85 px-3 py-1 text-xs font-semibold whitespace-nowrap text-cream ring-1 ring-gold/60 ${status === "ready" && point ? "" : "hidden"}`}
        >
          {point}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/70 to-transparent px-4 pt-10 pb-3">
          <p key={demo.melody ? tech : `${tech}-${cue}`} className="animate-fade-up text-center text-sm font-semibold text-cream sm:text-base">
            {cues[cue] ?? cues[0]}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" aria-hidden="true">
          {/* Bài có nốt đã có dải cao độ thay cho hàng chấm */}
          {(demo.melody ? [] : cues).map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === cue ? "w-7 bg-gold" : "w-3 bg-white/20"}`} />
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {demo.melody && (
            <button type="button" disabled={status !== "ready"} onClick={() => (sound ? mute.current() : hear())} className={`chip min-h-10 !px-3 text-xs ${sound ? "!border-gold/60 !text-gold" : ""}`}>
              {sound ? l.hush : l.hear}
            </button>
          )}
          <button type="button" aria-pressed={slow} onClick={() => setSlow((s) => !s)} className={`chip min-h-10 !px-3 text-xs ${slow ? "!border-teal/50 !text-teal" : ""}`}>
            {slow ? l.slow : l.normal}
          </button>
          <button
            type="button"
            onClick={() => {
              mute.current();
              setPlaying((p) => !p);
            }}
            className="chip min-h-10 !px-3 text-xs"
          >
            {playing ? l.pause : l.play}
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-3 gap-2 ${demo.views.length > 1 ? "" : "hidden"}`}>
        {demo.views.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setPicked({ tech, view: v })}
            className={`overflow-hidden rounded-xl text-left ring-1 transition ${view === v ? "ring-2 ring-gold" : "ring-white/10 hover:ring-white/35"}`}
          >
            <canvas
              ref={(el) => {
                small.current[v] = el;
              }}
              aria-hidden="true"
              className="aspect-[16/10] w-full bg-[#110c16]"
            />
            <span className={`block px-2 py-1.5 text-xs leading-snug font-semibold ${view === v ? "text-gold" : "text-cream/85"}`}>{text.views[v]}</span>
          </button>
        ))}
      </div>
      <p className="text-sm leading-snug text-cream/85">{note}</p>

      {ribbon ? (
        <div>
          <div className="mb-1 text-xs font-semibold text-cream/85">{l.pitch}</div>
          <div className="relative overflow-hidden rounded-xl bg-white/5">
            <svg viewBox={`0 0 ${STRIP.w} ${STRIP.h}`} preserveAspectRatio="none" className="block h-[74px] w-full" aria-hidden="true">
              {demo.guides.map((p) => (
                <line key={p} x1="0" x2={STRIP.w} y1={ribbon.y(p)} y2={ribbon.y(p)} stroke="currentColor" strokeOpacity=".22" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
              ))}
              <path d={ribbon.d} fill="var(--color-gold)" />
            </svg>
            <div ref={head} className="pointer-events-none absolute inset-y-0 w-0.5 bg-teal" />
            {demo.guides.map((p) => (
              <span key={p} className="pointer-events-none absolute left-1.5 -translate-y-1/2 rounded bg-[#171020]/85 px-1 text-[11px] leading-4 font-semibold text-cream" style={{ top: ribbon.y(p) }}>
                {guideName(p, lang)}
              </span>
            ))}
            {seek("absolute inset-0 h-full w-full cursor-pointer opacity-0")}
          </div>
        </div>
      ) : (
        seek("w-full accent-gold")
      )}
    </div>
  );
}
