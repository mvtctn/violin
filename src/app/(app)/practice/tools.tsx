"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { audio, click, makeBus } from "@/lib/audio/engine";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";
import { Recorder } from "@/components/audio/Recorder";
import { Icon } from "@/components/art/Icons";

export function PracticeTimer() {
  const router = useRouter();
  const t = useT();
  const [running, setRunning] = useState(false);
  const [secs, setSecs] = useState(0);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const started = useRef(0);
  const base = useRef(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSecs(base.current + Math.floor((Date.now() - started.current) / 1000)), 500);
    return () => clearInterval(id);
  }, [running]);
  async function save() {
    const minutes = Math.max(1, Math.round(secs / 60));
    try {
      const res = await api<{ minutes: number; xp: number }>("/api/practice", "POST", { minutes, kind: "free", note: note || undefined });
      setMsg(res.minutes > 0 ? t("p.saved", { n: res.minutes, xp: res.xp }) : t("p.alreadyLogged"));
      setSecs(0);
      base.current = 0;
      setNote("");
      router.refresh();
    } catch {
      setMsg(t("c.errSave"));
    }
  }
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  return (
    <div className="card p-6">
      <h2 className="flex items-center gap-2 font-display text-xl">
        <Icon name="clock" className="h-5 w-5 text-gold" /> {t("p.timer")}
      </h2>
      <div className="my-4 text-center font-mono text-6xl tracking-wider text-gold">
        {mm}:{ss}
      </div>
      <div className="btn-row flex flex-wrap justify-center gap-2">
        {running ? (
          <button
            className="btn btn-ghost"
            onClick={() => {
              base.current = secs;
              setRunning(false);
            }}
          >
            {t("p.pause")}
          </button>
        ) : (
          <button
            className="btn btn-gold"
            onClick={() => {
              started.current = Date.now();
              setRunning(true);
              setMsg(null);
            }}
          >
            {secs ? t("p.resume") : t("p.start")}
          </button>
        )}
        <button className="btn btn-ghost" disabled={running || secs < 30} onClick={save}>
          {t("p.saveSession")}
        </button>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder={t("p.notePh")} className="input mt-4" />
      {msg && <p className="mt-3 text-center text-sm text-teal">{msg}</p>}
    </div>
  );
}

export function Metronome() {
  const t = useT();
  const [bpm, setBpm] = useState(80);
  const [beats, setBeats] = useState(4);
  const [on, setOn] = useState(false);
  const [beat, setBeat] = useState(-1);
  const timer = useRef(0);
  const next = useRef(0);
  const count = useRef(0);
  const bus = useRef<GainNode | null>(null);
  const cfg = useRef({ bpm, beats });
  cfg.current = { bpm, beats };
  useEffect(() => () => clearInterval(timer.current), []);
  function start() {
    const c = audio();
    bus.current ??= makeBus(0.8);
    next.current = c.currentTime + 0.1;
    count.current = 0;
    setOn(true);
    timer.current = window.setInterval(() => {
      while (next.current < c.currentTime + 0.12) {
        const b = count.current % cfg.current.beats;
        click(bus.current!, next.current, b === 0);
        const delay = (next.current - c.currentTime) * 1000;
        setTimeout(() => setBeat(b), Math.max(0, delay));
        next.current += 60 / cfg.current.bpm;
        count.current++;
      }
    }, 25);
  }
  function stop() {
    clearInterval(timer.current);
    setOn(false);
    setBeat(-1);
  }
  const swing = beat < 0 ? 0 : beat % 2 === 0 ? -24 : 24;
  return (
    <div className="card p-6">
      <h2 className="flex items-center gap-2 font-display text-xl">
        <Icon name="metronome" className="h-5 w-5 text-gold" /> {t("p.metronome")}
      </h2>
      <div className="my-4 flex flex-col items-center">
        <svg viewBox="0 0 120 120" className="h-36">
          <path d="M30,110 L60,10 L90,110 Z" fill="#9c4f26" stroke="#3d1608" />
          <g style={{ transform: `rotate(${swing}deg)`, transformOrigin: "60px 100px", transition: `transform ${60 / bpm}s ease-in-out` }}>
            <line x1="60" y1="100" x2="60" y2="22" stroke="#e8cf9e" strokeWidth="3" />
            <rect x="52" y={40 + (200 - bpm) / 6} width="16" height="10" rx="2" fill="#e2b45b" />
          </g>
        </svg>
        <div className="mt-2 flex gap-2">
          {Array.from({ length: beats }).map((_, i) => (
            <span key={i} className={`h-4 w-4 rounded-full transition ${beat === i ? (i === 0 ? "scale-125 bg-gold" : "scale-110 bg-teal") : "bg-white/15"}`} />
          ))}
        </div>
      </div>
      <label className="flex items-center gap-3">
        <span className="w-16 text-sm text-muted">{t("pa.tempo")}</span>
        <input type="range" min={40} max={200} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="flex-1 accent-[#e2b45b]" />
        <b className="w-20 text-right">{bpm} BPM</b>
      </label>
      <div className="mt-3 flex items-center gap-2">
        <span className="w-16 text-sm text-muted">{t("p.meter")}</span>
        {[2, 3, 4, 6].map((b) => (
          <button key={b} onClick={() => setBeats(b)} className={`chip !px-3 !py-1 ${beats === b ? "!bg-gold !text-ink" : ""}`}>
            {b}/4
          </button>
        ))}
      </div>
      <button onClick={on ? stop : start} className={`btn mt-4 w-full ${on ? "btn-ghost" : "btn-gold"}`}>
        {on ? t("c.stop") : t("p.start")}
      </button>
    </div>
  );
}

type Rec = { id: string; title: string; lesson_id: string | null; duration_ms: number; size_bytes: number; created_at: string };

export function RecordingsPanel() {
  const t = useT();
  const lang = useLang();
  const [items, setItems] = useState<Rec[] | null>(null);
  async function load() {
    const r = await fetch("/api/recordings").then((x) => x.json()).catch(() => ({ items: [] }));
    setItems(r.items ?? []);
  }
  useEffect(() => {
    load();
  }, []);
  async function del(id: string) {
    if (!confirm(t("p.confirmDel"))) return;
    await fetch(`/api/recordings/${id}`, { method: "DELETE" });
    load();
  }
  return (
    <div className="space-y-4">
      <Recorder songId="twinkle" onSaved={load} />
      <div className="card p-5">
        <h2 className="mb-3 flex items-center gap-2 font-display text-xl">
          <Icon name="mic" className="h-5 w-5 text-gold" /> {t("p.recordings")}
        </h2>
        {items == null ? (
          <p className="text-muted">{t("c.loading")}</p>
        ) : items.length === 0 ? (
          <p className="text-muted">{t("p.empty")}</p>
        ) : (
          <ul className="space-y-3">
            {items.map((r) => (
              <li key={r.id} className="rounded-xl bg-white/5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.title}</div>
                    <div className="text-xs text-muted">
                      {new Date(r.created_at).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} · {Math.round(r.duration_ms / 1000)}s · {(r.size_bytes / 1024).toFixed(0)} KB
                    </div>
                  </div>
                  <button onClick={() => del(r.id)} className="text-sm text-red-300 hover:text-red-200">
                    {t("p.delete")}
                  </button>
                </div>
                <audio src={`/api/recordings/${r.id}`} controls preload="none" className="mt-2 w-full" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
