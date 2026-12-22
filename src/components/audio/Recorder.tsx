"use client";
import { useEffect, useRef, useState } from "react";
import { audio, Ensemble } from "@/lib/audio/engine";
import { songById } from "@/content/songs";
import { useLang } from "@/lib/i18n-client";
import { RecordingReport } from "./RecordingReport";

function pickMime() {
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return m;
  return "";
}

/** Ghi âm bằng MediaRecorder, có thể phát phần đệm piano + cello cùng lúc, nghe lại và lưu lên server. */
export function Recorder({
  lessonId,
  songId,
  defaultTitle,
  countInBars = 1,
  withBacking,
  onSaved,
  onActiveChange,
}: {
  lessonId?: string;
  songId?: string;
  defaultTitle?: string;
  countInBars?: number;
  withBacking?: boolean;
  onSaved?: (id: string) => void;
  onActiveChange?: (rec: boolean) => void;
}) {
  const en = useLang() === "en";
  const [state, setState] = useState<"idle" | "rec" | "review" | "saving">("idle");
  const [err, setErr] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [secs, setSecs] = useState(0);
  const [title, setTitle] = useState(defaultTitle ?? (en ? "My recording" : "Bản ghi của tôi"));
  const [backing, setBacking] = useState(withBacking ?? !!songId);
  const [levels, setLevels] = useState<number[]>(Array(40).fill(0));
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const t0 = useRef(0);
  const timer = useRef(0);
  const src = useRef<MediaStreamAudioSourceNode | null>(null);
  const raf = useRef(0);
  const ens = useRef<Ensemble | null>(null);
  const song = songId ? songById(songId) : undefined;

  useEffect(() => {
    if (defaultTitle) setTitle(defaultTitle);
  }, [defaultTitle]);

  useEffect(() => {
    setBacking(withBacking ?? !!songId);
  }, [songId, withBacking]);

  useEffect(() => {
    onActiveChange?.(state === "rec");
  }, [state, onActiveChange]);

  useEffect(() => () => cleanup(), []);  
  function cleanup() {
    clearInterval(timer.current);
    cancelAnimationFrame(raf.current);
    src.current?.disconnect();
    src.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    ens.current?.stop();
  }

  async function start() {
    setErr(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      stream.current = s;
      const mime = pickMime();
      const r = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 128000 } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        const b = new Blob(chunks, { type: (r.mimeType || "audio/webm").split(";")[0] });
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setState("review");
      };
      // Đo mức âm để vẽ sóng
      const ctx = audio();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      src.current = ctx.createMediaStreamSource(s);
      src.current.connect(an);
      const buf = new Float32Array(an.fftSize);
      const draw = () => {
        an.getFloatTimeDomainData(buf);
        let m = 0;
        for (const v of buf) m = Math.max(m, Math.abs(v));
        setLevels((l) => [...l.slice(1), Math.min(1, m * 1.6)]);
        raf.current = requestAnimationFrame(draw);
      };
      draw();
      r.start(250);
      rec.current = r;
      t0.current = Date.now();
      setSecs(0);
      timer.current = window.setInterval(() => {
        const s2 = Math.floor((Date.now() - t0.current) / 1000);
        setSecs(s2);
        if (s2 >= 180) stop();
      }, 250);
      setState("rec");
      if (backing && song) (ens.current ??= new Ensemble()).play(song, song.bpm, { violin: false, viola: true, piano: true, cello: true, click: false }, countInBars);
    } catch {
      setErr(en ? "Can't access the microphone. Please allow microphone access in your browser." : "Không truy cập được micro. Hãy cho phép quyền micro trong trình duyệt.");
    }
  }
  function stop() {
    if (rec.current?.state === "recording") rec.current.stop();
    cleanup();
  }
  async function save() {
    if (!blob) return;
    setState("saving");
    try {
      const q = new URLSearchParams({ title, duration: String(secs * 1000) });
      if (lessonId) q.set("lessonId", lessonId);
      if (songId) q.set("songId", songId);
      const res = await fetch(`/api/recordings?${q}`, { method: "POST", headers: { "Content-Type": blob.type || "audio/webm" }, body: blob });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? "Lưu thất bại");
      if (data.newBadges?.length) window.dispatchEvent(new CustomEvent("violin:badges", { detail: data.newBadges }));
      onSaved?.(data.id);
      setState("idle");
      setUrl(null);
      setBlob(null);
    } catch (e) {
      setErr(e instanceof Error && !en ? e.message : en ? "Couldn't save the recording. You may be over the limit." : "Lưu thất bại");
      setState("review");
    }
  }

  return (
    <div className="card p-5">
      <div className="flex h-20 items-center gap-[3px]">
        {levels.map((l, i) => (
          <span key={i} className="flex-1 rounded-full bg-gradient-to-t from-rose to-gold transition-all" style={{ height: `${8 + l * 92}%`, opacity: state === "rec" ? 1 : 0.25 }} />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {state === "idle" && (
          <>
            <button onClick={start} className="btn btn-gold">
              <span className="h-3 w-3 rounded-full bg-red-600" /> {en ? "Record" : "Ghi âm"}
            </button>
            {song && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={backing} onChange={(e) => setBacking(e.target.checked)} className="accent-[#e2b45b]" />
                {en ? "Play piano + cello backing" : "Phát phần đệm piano + cello"} “{song.title}”
              </label>
            )}
          </>
        )}
        {state === "rec" && (
          <>
            <button onClick={stop} className="btn btn-ghost">
              ■ {en ? "Stop" : "Dừng"}
            </button>
            <span className="flex items-center gap-2 font-mono text-lg">
              <span className="h-3 w-3 animate-pulse rounded-full bg-red-500" />
              {String(Math.floor(secs / 60)).padStart(2, "0")}:{String(secs % 60).padStart(2, "0")}
            </span>
          </>
        )}
        {(state === "review" || state === "saving") && url && (
          <div className="w-full space-y-3">
            <audio src={url} controls className="w-full" />
            {blob && <RecordingReport blob={blob} audioUrl={url} song={song} />}
            <div className="flex flex-wrap gap-2">
              <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 80))} className="input max-w-xs" />
              <button onClick={save} disabled={state === "saving"} className="btn btn-gold">
                {state === "saving" ? en ? "Saving…" : "Đang lưu…" : en ? "💾 Save recording" : "💾 Lưu bản ghi"}
              </button>
              <button
                onClick={() => {
                  setUrl(null);
                  setBlob(null);
                  setState("idle");
                }}
                className="btn btn-ghost"
              >
                {en ? "Record again" : "Ghi lại"}
              </button>
            </div>
          </div>
        )}
      </div>
      {err && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{err}</p>}
    </div>
  );
}
