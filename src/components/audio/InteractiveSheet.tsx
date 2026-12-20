"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ensemble } from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { songToMusicXML } from "@/lib/musicxml";
import { api } from "@/lib/client";
import { fingeringFor, freqToNote, midiToNote, noteName, noteToMidi, parseSeq } from "@/lib/music";
import type { Song } from "@/content/songs";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";

type SavedScore = { id: string; title: string; size_bytes: number; created_at: string };

export function InteractiveSheet({ songs }: { songs: Song[] }) {
  const t = useT();
  const lang = useLang();
  const [songId, setSongId] = useState(songs[0].id);
  const [transpose, setTranspose] = useState(0);
  const [tempoPct, setTempoPct] = useState(100);
  const [loopA, setLoopA] = useState(0);
  const [loopB, setLoopB] = useState(3);
  const [showFingers, setShowFingers] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [followMic, setFollowMic] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [noteStatus, setNoteStatus] = useState<Record<number, "ok" | "bad">>({});
  const [uploads, setUploads] = useState<SavedScore[]>([]);
  const [rights, setRights] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const ensRef = useRef<Ensemble | null>(null);
  const micRef = useRef<Mic | null>(null);
  const rafRef = useRef(0);

  const baseSong = songs.find((s) => s.id === songId) ?? songs[0];

  const transposedSong: Song = useMemo(() => {
    const start = Math.max(0, Math.min(loopA, baseSong.measures.length - 1));
    const end = Math.max(start, Math.min(loopB, baseSong.measures.length - 1));
    const slice = baseSong.measures.slice(start, end + 1);
    const measures = transpose === 0
      ? slice
      : slice.map((m) => ({
          ...m,
          n: m.n
            .split(/\s+/)
            .map((tok) => {
              const [np, d] = tok.split(":");
              if (!np || np === "R") return tok;
              const next = midiToNote(noteToMidi(np) + transpose);
              return d ? `${next}:${d}` : next;
            })
            .join(" "),
        }));
    return { ...baseSong, measures };
  }, [baseSong, loopA, loopB, transpose]);

  const flatNotes = useMemo(() => {
    let idx = 0;
    return transposedSong.measures.flatMap((m, mi) =>
      parseSeq(m.n)
        .filter((e) => e.note)
        .map((e) => {
          const midi = noteToMidi(e.note!);
          const f = fingeringFor(e.note!);
          return { idx: idx++, mi, note: e.note!, midi, beats: e.beats, finger: f?.finger ?? 0, bow: idx % 2 === 0 ? "⊓" : "V" };
        }),
    );
  }, [transposedSong]);

  useEffect(() => {
    fetch("/api/scores")
      .then((r) => r.json())
      .then((d: { items?: SavedScore[] }) => setUploads(d.items ?? []))
      .catch(() => undefined);
    return () => stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopAll() {
    cancelAnimationFrame(rafRef.current);
    ensRef.current?.stop();
    micRef.current?.stop();
    micRef.current = null;
    setPlaying(false);
    setActiveIdx(-1);
  }

  async function startPlay() {
    stopAll();
    setNoteStatus({});
    const bpm = Math.round((transposedSong.bpm * tempoPct) / 100);
    const e = (ensRef.current ??= new Ensemble());
    const tl = e.play(transposedSong, bpm, { violin: true, viola: true, piano: true, cello: true, click: false }, 1);
    let m: Mic | null = null;
    if (followMic) {
      try {
        m = new Mic();
        await m.start();
        micRef.current = m;
      } catch {}
    }
    setPlaying(true);
    const tick = () => {
      const elapsed = e.elapsed();
      const idx = tl.violin.findIndex((n) => elapsed >= n.t && elapsed < n.t + n.dur);
      setActiveIdx(idx);
      if (m && idx >= 0) {
        const p = m.read();
        if (p) {
          const fn = freqToNote(p.freq);
          setNoteStatus((prev) => ({
            ...prev,
            [idx]: fn.midi === tl.violin[idx].midi && Math.abs(fn.cents) <= 45 ? "ok" : "bad",
          }));
        }
      }
      if (elapsed > tl.total + 0.3) {
        stopAll();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  function downloadXml() {
    const xml = songToMusicXML(transposedSong);
    const blob = new Blob([xml], { type: "application/vnd.recordare.musicxml+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${baseSong.id}.musicxml`;
    a.click();
  }

  async function handleUpload(file: File) {
    setUploadMsg(null);
    if (!rights) {
      setUploadMsg(t("sh.rightsReq"));
      return;
    }
    if (file.size > 1048576) {
      setUploadMsg(t("sh.tooLarge"));
      return;
    }
    const text = await file.text();
    try {
      await api("/api/scores", "POST", { title: file.name.slice(0, 120), xmlData: text, rightsConfirmed: true });
      setUploadMsg(t("sh.uploaded"));
      const d = await fetch("/api/scores").then((r) => r.json()) as { items?: SavedScore[] };
      setUploads(d.items ?? []);
    } catch {
      setUploadMsg(t("c.errSave"));
    }
  }

  return (
    <div className="space-y-6">
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={songId}
            onChange={(e) => {
              stopAll();
              setSongId(e.target.value);
              setLoopA(0);
              setLoopB(3);
            }}
            className="input max-w-xs"
          >
            {songs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => (playing ? stopAll() : startPlay())} className={`btn ${playing ? "btn-ghost" : "btn-gold"}`}>
            {playing ? t("c.stop") : t("sh.play")}
          </button>
          <button type="button" onClick={downloadXml} className="btn btn-ghost text-xs">
            <Icon name="sheet" className="h-4 w-4" /> MusicXML
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-muted">{t("sh.bars")}:</span>
            <input type="number" min={1} max={baseSong.measures.length} value={loopA + 1} onChange={(e) => setLoopA(Math.max(0, Number(e.target.value) - 1))} className="input !w-16 !py-1" />
            <span>–</span>
            <input type="number" min={1} max={baseSong.measures.length} value={loopB + 1} onChange={(e) => setLoopB(Math.max(loopA, Number(e.target.value) - 1))} className="input !w-16 !py-1" />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">{t("pa.tempo")}:</span>
            <input type="range" min={50} max={125} value={tempoPct} onChange={(e) => setTempoPct(Number(e.target.value))} className="w-24 accent-[#e2b45b]" />
            <b>{tempoPct}%</b>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">{t("sh.transpose")}:</span>
            <input type="number" min={-12} max={12} value={transpose} onChange={(e) => setTranspose(Math.max(-12, Math.min(12, Number(e.target.value))))} className="input !w-16 !py-1" />
          </label>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={showFingers} onChange={(e) => setShowFingers(e.target.checked)} className="accent-[#e2b45b]" />
            <span>{t("sh.fingers")}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={followMic} onChange={(e) => setFollowMic(e.target.checked)} className="accent-[#5fb3a1]" />
            <span>{t("sh.followMic")}</span>
          </label>
        </div>

        {/* Interactive Note Strip with Score Following */}
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0d0a12] p-4">
          <div className="flex min-w-max gap-2">
            {flatNotes.map((n, i) => {
              const st = noteStatus[i];
              const isCur = i === activeIdx;
              return (
                <div
                  key={n.idx}
                  className={`flex w-14 flex-col items-center rounded-xl border px-2 py-2.5 text-center transition ${
                    isCur
                      ? "scale-105 border-gold bg-gold/25 text-cream"
                      : st === "ok"
                        ? "border-teal/50 bg-teal/15 text-teal"
                        : st === "bad"
                          ? "border-red-500/50 bg-red-500/15 text-red-300"
                          : "border-white/10 bg-white/[0.03] text-cream/85"
                  }`}
                >
                  {showFingers && <span className="text-[10px] text-gold">{n.bow}</span>}
                  <span className="font-display text-lg font-bold">{noteName(n.note, lang)}</span>
                  {showFingers && <span className="text-[10px] text-muted">f{n.finger}</span>}
                  <span className="mt-0.5 text-[10px] opacity-60">#{n.mi + loopA + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Private MusicXML Upload */}
      <div className="card space-y-3 p-5">
        <h3 className="font-display text-lg font-bold">{t("sh.uploadTitle")}</h3>
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 accent-[#e2b45b]" />
          <span>{t("sh.rightsLabel")}</span>
        </label>
        <input
          type="file"
          accept=".xml,.musicxml"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleUpload(f);
          }}
          className="text-xs text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-gold file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink"
        />
        {uploadMsg && <p className="text-xs text-teal">{uploadMsg}</p>}
        {uploads.length > 0 && (
          <ul className="divide-y divide-white/5 text-xs">
            {uploads.map((u) => (
              <li key={u.id} className="flex justify-between py-2">
                <span>{u.title}</span>
                <span className="text-muted">{(u.size_bytes / 1024).toFixed(1)} KB</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
