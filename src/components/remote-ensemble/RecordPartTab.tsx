"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Ensemble } from "@/lib/audio/engine";
import { songById } from "@/content/songs";
import { computePeaks } from "@/lib/ensemble-dsp";
import { enqueueTake, listPendingTakes, removePendingTake, uploadTakeChunked, type PendingTake } from "@/lib/audio/upload-queue";
import { useLang } from "@/lib/i18n-client";
import { Fingerboard, Staff } from "@/components/MusicArt";
import { parseSeq } from "@/lib/music";
import { Icon } from "@/components/art/Icons";
import type { PartItem, TakeItem } from "./types";

const LATENCY_STORE = "violit_device_latency_ms";

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

export function RecordPartTab({
  projectId,
  songId,
  defaultTempo,
  parts,
  takes,
  canRecord,
  onUploaded,
}: {
  projectId: string;
  songId: string;
  defaultTempo: number;
  parts: PartItem[];
  takes: TakeItem[];
  canRecord: boolean;
  onUploaded: () => void;
}) {
  const en = useLang() === "en";
  const song = songById(songId);
  const [partId, setPartId] = useState(parts[0]?.id ?? "");
  const [guideOn, setGuideOn] = useState(true);
  const [clickOn, setClickOn] = useState(true);
  const [countInBars, setCountInBars] = useState(1);
  const [tempoPct, setTempoPct] = useState(100);
  const [filtersOn, setFiltersOn] = useState(false); // OFF by default for instruments!
  const [latencyMs, setLatencyMs] = useState(40);
  const [note, setNote] = useState("");

  const [state, setState] = useState<"idle" | "rec" | "uploading">("idle");
  const [vu, setVu] = useState(0);
  const [clipped, setClipped] = useState(false);
  const [secs, setSecs] = useState(0);
  const [uploadPct, setUploadPct] = useState(0);
  const [pending, setPending] = useState<PendingTake[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Tap latency calibration
  const tapTimes = useRef<number[]>([]);
  const [calActive, setCalActive] = useState(false);

  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ensRef = useRef<Ensemble | null>(null);
  const timerRef = useRef(0);
  const rafRef = useRef(0);
  const t0Ref = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const recTempo = Math.max(40, Math.round((defaultTempo * tempoPct) / 100));

  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(LATENCY_STORE));
      if (Number.isFinite(v) && v >= 0 && v <= 500) setLatencyMs(v);
    } catch {
      /* ignore */
    }
  }, []);

  const refreshPending = useCallback(async () => {
    setPending(await listPendingTakes(projectId));
  }, [projectId]);

  useEffect(() => {
    void refreshPending();
    const retry = async () => {
      const list = await listPendingTakes(projectId);
      for (const item of list) {
        const res = await uploadTakeChunked(item);
        if (res.ok) {
          await removePendingTake(item.id);
          onUploaded();
        }
      }
      await refreshPending();
    };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [projectId, refreshPending, onUploaded]);

  const stopAll = useCallback(() => {
    clearInterval(timerRef.current);
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ensRef.current?.stop();
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  const startRec = async () => {
    if (!partId || !canRecord) return;
    setErr(null);
    setMsg(null);
    setClipped(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: filtersOn,
          noiseSuppression: filtersOn,
          autoGainControl: filtersOn,
        },
      });
      streamRef.current = stream;

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Float32Array(an.fftSize);
      const drawVu = () => {
        an.getFloatTimeDomainData(buf);
        let peak = 0;
        for (const v of buf) peak = Math.max(peak, Math.abs(v));
        setVu(Math.min(1, peak * 1.4));
        if (peak >= 0.96) setClipped(true);
        rafRef.current = requestAnimationFrame(drawVu);
      };
      drawVu();

      const mime = pickMime();
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 128000 } : undefined);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = async () => {
        const durMs = Math.max(200, Date.now() - t0Ref.current);
        const cleanMime = (mr.mimeType || "audio/webm").split(";")[0];
        const blob = new Blob(chunks, { type: cleanMime });

        // Compute waveform peaks on client (0 server CPU!)
        let peaks: number[] = [];
        try {
          const decCtx = new AudioContext();
          const ab = await blob.arrayBuffer();
          const decoded = await decCtx.decodeAudioData(ab);
          peaks = computePeaks(decoded.getChannelData(0), 600);
          void decCtx.close();
        } catch {
          /* ignore */
        }

        const beatsPerBar = song?.beatsPerBar ?? 4;
        const countInMs = Math.round(countInBars * beatsPerBar * (60_000 / Math.max(40, recTempo)));

        const item: Omit<PendingTake, "id" | "createdAt"> = {
          projectId,
          partId,
          mime: cleanMime,
          durationMs: durMs,
          tempoBpm: recTempo,
          countInMs,
          latencyMs,
          peaks,
          note: note.trim(),
          blob,
        };

        setState("uploading");
        setUploadPct(5);
        const res = await uploadTakeChunked(item, setUploadPct);
        if (res.ok) {
          setMsg(
            res.tempoMismatch
              ? en
                ? "Take saved! Recorded at a different tempo so it was NOT auto-placed on the timeline."
                : "Đã lưu take! Do thu ở tempo chậm khác tempo gốc nên chưa tự đặt lên timeline."
              : en
                ? "Take uploaded & added!"
                : "Đã tải take lên dự án!",
          );
          setNote("");
          onUploaded();
        } else if (res.error === "network_error") {
          await enqueueTake({ ...item, id: crypto.randomUUID(), createdAt: Date.now() });
          setErr(en ? "Offline: saved safely in browser queue. Will auto-upload when online." : "Mất mạng: đã lưu an toàn trong IndexedDB và sẽ tự tải lại khi có mạng.");
          await refreshPending();
        } else {
          setErr(en ? `Upload failed: ${res.error}` : `Tải lên thất bại: ${res.error}`);
        }
        setState("idle");
        setUploadPct(0);
      };

      mr.start(250);
      recRef.current = mr;
      t0Ref.current = Date.now();
      setSecs(0);
      timerRef.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - t0Ref.current) / 1000);
        setSecs(s);
        if (s >= 480) stopRec(); // 8 min max
      }, 250);
      setState("rec");

      if (song && (guideOn || clickOn)) {
        (ensRef.current ??= new Ensemble()).play(
          song,
          recTempo,
          { violin: guideOn, viola: guideOn, piano: guideOn, cello: guideOn, click: clickOn },
          countInBars,
        );
      }
    } catch {
      setErr(en ? "Microphone permission denied." : "Không truy cập được micro.");
      stopAll();
    }
  };

  const stopRec = () => {
    if (recRef.current?.state === "recording") recRef.current.stop();
    stopAll();
  };

  // Real AudioContext-scheduled click latency calibration (compares tap time vs actual click time, NOT first tap)
  const calClickTimes = useRef<number[]>([]);
  const calTimerRef = useRef<number>(0);

  const handleCalTap = async () => {
    if (!calActive) {
      const { audio, click, makeBus } = await import("@/lib/audio/engine");
      const ctx = audio();
      await ctx.resume().catch(() => undefined);
      const bus = makeBus(0.75, 0, undefined, 0);
      const intervalMs = 600;
      const basePerf = performance.now() + 250;
      const baseCtx = ctx.currentTime + 0.25;
      const scheduled: number[] = [];
      for (let i = 0; i < 8; i++) {
        click(bus, baseCtx + (i * intervalMs) / 1000, i % 4 === 0);
        scheduled.push(basePerf + i * intervalMs);
      }
      calClickTimes.current = scheduled;
      tapTimes.current = [];
      setCalActive(true);
      setMsg(en ? "Tap this button on each click (8 clicks)..." : "Chạm nút này theo đúng 8 tiếng click...");
      window.clearTimeout(calTimerRef.current);
      calTimerRef.current = window.setTimeout(() => {
        setCalActive(false);
        calClickTimes.current = [];
      }, 6500);
      return;
    }

    const now = performance.now();
    // Compare tap against the nearest ACTUAL scheduled AudioContext click timestamp
    let bestDiff = Infinity;
    for (const ct of calClickTimes.current) {
      const d = now - ct;
      if (Math.abs(d) < Math.abs(bestDiff)) bestDiff = d;
    }
    if (Number.isFinite(bestDiff) && Math.abs(bestDiff) < 400) {
      tapTimes.current.push(bestDiff);
    }
    if (tapTimes.current.length >= 4) {
      const sorted = [...tapTimes.current].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const est = Math.max(0, Math.min(350, Math.round(median)));
      setLatencyMs(est);
      try {
        localStorage.setItem(LATENCY_STORE, String(est));
      } catch {
        /* ignore */
      }
      window.clearTimeout(calTimerRef.current);
      calClickTimes.current = [];
      setCalActive(false);
      setMsg(en ? `Latency calibrated vs click: ${est} ms` : `Đã đo độ trễ so với click thật: ${est} ms`);
    }
  };

  const partTakes = takes.filter((t) => t.part_id === partId);
  const events = song ? song.measures.flatMap((m) => parseSeq(m.n)) : [];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#CFA55B]/35 bg-[#2A1B37] px-4 py-2.5 text-xs text-[#EED9A4]">
        {en
          ? "Please wear headphones so guide audio & metronome clicks do not bleed into your microphone."
          : "Bắt buộc đeo tai nghe để tiếng nhạc đệm và click đếm nhịp không lọt vào micro."}
      </div>

      {/* Controls */}
      <div className="grid gap-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs text-muted">
          <span>{en ? "Part to record" : "Bè cần thu"}</span>
          <select value={partId} onChange={(e) => setPartId(e.target.value)} className="input bg-[#171020] text-sm">
            {parts.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs text-muted">
          <span>{en ? `Practice tempo (${tempoPct}% · ${recTempo} BPM)` : `Tempo thu (${tempoPct}% · ${recTempo} BPM)`}</span>
          <input type="range" min={60} max={100} step={5} value={tempoPct} onChange={(e) => setTempoPct(Number(e.target.value))} className="w-full accent-[#CFA55B]" />
        </label>

        <label className="space-y-1 text-xs text-muted">
          <span>{en ? "Count-in bars" : "Đếm vào"}</span>
          <select value={countInBars} onChange={(e) => setCountInBars(Number(e.target.value))} className="input bg-[#171020] text-sm">
            <option value={0}>{en ? "Off" : "Tắt"}</option>
            <option value={1}>1 {en ? "bar" : "ô nhịp"}</option>
            <option value={2}>2 {en ? "bars" : "ô nhịp"}</option>
          </select>
        </label>

        <label className="space-y-1 text-xs text-muted">
          <span>{en ? `Latency compensation (${latencyMs} ms)` : `Bù độ trễ (${latencyMs} ms)`}</span>
          <div className="flex gap-2">
            <input type="number" min={0} max={500} value={latencyMs} onChange={(e) => setLatencyMs(Number(e.target.value) || 0)} className="input bg-[#171020] text-xs" />
            <button type="button" onClick={handleCalTap} className="shrink-0 rounded-xl bg-[#171020] px-2.5 text-[11px] font-bold text-[#CFA55B]">
              {calActive ? `${tapTimes.current.length}/8` : en ? "Tap" : "Đo"}
            </button>
          </div>
        </label>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:col-span-2 lg:col-span-4">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={guideOn} onChange={(e) => setGuideOn(e.target.checked)} className="accent-[#CFA55B]" />
            <span>{en ? "Play guide backing" : "Nghe bè hướng dẫn"}</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={clickOn} onChange={(e) => setClickOn(e.target.checked)} className="accent-[#5FB3A1]" />
            <span>{en ? "Metronome click" : "Click đếm nhịp"}</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={filtersOn} onChange={(e) => setFiltersOn(e.target.checked)} className="accent-[#C55D8A]" />
            <span>{en ? "Mic noise filters (noisy room only)" : "Bật lọc ồn micro (chỉ khi chỗ ồn)"}</span>
          </label>
        </div>
      </div>

      {/* Staff + Fingerboard preview */}
      {song && (
        <div className="grid gap-3 rounded-3xl border border-white/10 bg-[#171020] p-3 lg:grid-cols-[1fr_320px]">
          <div className="thin-scroll overflow-x-auto">
            <Staff events={events.slice(0, 32)} active={-1} beatsPerBar={song.beatsPerBar} className="h-[115px] w-auto" />
          </div>
          <div className="flex items-center justify-center">
            <Fingerboard note={events.find((e) => e.note)?.note} size="sm" showNames className="h-[115px] w-full" />
          </div>
        </div>
      )}

      {/* VU Meter + Big Record button */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#2A1B37] p-5">
        <div className="min-w-[180px] flex-1 space-y-2">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>VU Meter</span>
            {clipped && <span className="font-bold text-red-400">CLIP!</span>}
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-[#171020]">
            <div className="h-full transition-all" style={{ width: `${Math.round(vu * 100)}%`, backgroundColor: clipped ? "#ef4444" : vu > 0.78 ? "#CFA55B" : "#5FB3A1" }} />
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} placeholder={en ? "Take note (e.g. bar 12 clean)..." : "Ghi chú cho lần thu này..."} className="input !py-1.5 bg-[#171020] text-xs" />
        </div>

        <div className="flex items-center gap-3">
          {state === "idle" && (
            <button
              type="button"
              disabled={!canRecord || !partId}
              onClick={() => void startRec()}
              className="flex min-h-12 items-center gap-2 rounded-full bg-[#CFA55B] px-6 text-sm font-bold text-[#171020] disabled:opacity-40"
            >
              <span className="h-3 w-3 rounded-full bg-red-600" />
              {en ? "Start Recording" : "Bắt đầu thu"}
            </button>
          )}
          {state === "rec" && (
            <button type="button" onClick={stopRec} className="flex min-h-12 items-center gap-2 rounded-full bg-red-500 px-6 text-sm font-bold text-white">
              <Icon name="stop" className="h-4 w-4" />
              {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
            </button>
          )}
          {state === "uploading" && (
            <div className="rounded-full bg-[#171020] px-5 py-3 text-xs font-bold text-[#5FB3A1] tabular-nums">
              {en ? `Uploading ${uploadPct}%...` : `Đang tải lên ${uploadPct}%...`}
            </div>
          )}
        </div>
      </div>

      {msg && <p className="text-xs font-semibold text-[#5FB3A1]">{msg}</p>}
      {err && <p className="text-xs text-red-300">{err}</p>}
      {pending.length > 0 && (
        <div className="rounded-2xl border border-[#CFA55B]/40 bg-[#171020] px-4 py-2 text-xs text-[#EED9A4]">
          {en ? `${pending.length} take(s) waiting offline to auto-upload.` : `${pending.length} take đang chờ mạng để tự tải lại.`}
        </div>
      )}

      {/* Takes list for selected part */}
      <div className="space-y-2 rounded-3xl border border-white/10 bg-[#2A1B37] p-4">
        <h3 className="font-display text-lg font-bold text-[#F6EDDF]">
          {en ? `Takes (${partTakes.length})` : `Các lần thu (${partTakes.length})`}
        </h3>
        {partTakes.length === 0 ? (
          <p className="text-xs text-muted">{en ? "No takes for this part yet." : "Chưa có take nào cho bè này."}</p>
        ) : (
          partTakes.map((tk, idx) => (
            <div key={tk.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#171020] px-3 py-2 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#EED9A4]">Take #{partTakes.length - idx}</span>
                  {tk.is_selected && <span className="rounded-full bg-[#5FB3A1] px-2 py-0.5 text-[10px] font-bold text-[#171020]">{en ? "Active" : "Đang dùng"}</span>}
                  <span className="text-muted tabular-nums">{(tk.duration_ms / 1000).toFixed(1)}s · {tk.tempo_bpm ?? defaultTempo} BPM · lag {tk.latency_ms}ms</span>
                </div>
                {tk.note && <div className="text-[11px] text-muted">{tk.note}</div>}
              </div>
              <div className="flex items-center gap-2">
                {!tk.is_selected && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/remote-ensemble/${projectId}/takes`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "select", takeId: tk.id }),
                      });
                      onUploaded();
                    }}
                    className="rounded-full border border-[#5FB3A1]/50 px-3 py-1 text-[11px] text-[#5FB3A1]"
                  >
                    {en ? "Use take" : "Chọn take"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/remote-ensemble/${projectId}/takes`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "delete", takeId: tk.id }),
                    });
                    onUploaded();
                  }}
                  className="text-red-300 underline"
                >
                  {en ? "Delete" : "Xoá"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
