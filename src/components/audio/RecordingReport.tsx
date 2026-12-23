"use client";
import { useMemo, useRef, useState } from "react";
import { advise, barNotes, fromAnalysis, weakBars } from "@/lib/audio/advice";
import { getLevel } from "@/lib/audio/tuning";
import { analyzeAudioBlob, type AnalysisReport } from "@/lib/audio/analyze";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";
import { noteName } from "@/lib/music";
import type { Song } from "@/content/songs";
import { AdviceList, barsText } from "./RunReport";

export function RecordingReport({
  blob,
  audioUrl,
  recordingId,
  song,
}: {
  blob: Blob;
  audioUrl: string;
  recordingId?: string;
  song?: Song;
}) {
  const t = useT();
  const lang = useLang();
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [consent, setConsent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiErr, setAiErr] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const tips = useMemo(() => {
    if (!report || !song || !report.notes.length) return null;
    const level = getLevel();
    const notes = barNotes(song, 60 / (report.tempoBpm ?? song.bpm)).slice(0, report.notes.length);
    const results = fromAnalysis(report.notes, level);
    return { advice: advise(notes, results, level), weak: weakBars(notes, results) };
  }, [report, song]);

  async function runAnalyze() {
    setAnalyzing(true);
    setAiErr(null);
    try {
      const r = await analyzeAudioBlob(blob, { song });
      setReport(r);
    } catch {
      setAiErr(t("ai.errAnalyze"));
    } finally {
      setAnalyzing(false);
    }
  }

  function playSlice(start: number, end: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, start - 0.15);
    void el.play();
    const stopAt = end + 0.2;
    const onTime = () => {
      if (el.currentTime >= stopAt) {
        el.pause();
        el.removeEventListener("timeupdate", onTime);
      }
    };
    el.addEventListener("timeupdate", onTime);
  }

  async function askAI() {
    if (!report || !consent) return;
    setAiLoading(true);
    setAiErr(null);
    try {
      const res = await api<{ enabled: boolean; feedback?: string; error?: string }>("/api/ai/feedback", "POST", {
        consent: true,
        recordingId,
        songId: song?.id,
        songTitle: song?.title,
        lang,
        summary: {
          durationSec: report.durationSec,
          pitchScore: report.pitchScore,
          rhythmScore: report.rhythmScore,
          toneScore: report.toneScore,
          vibratoRateHz: report.vibratoRateHz,
          vibratoWidthCents: report.vibratoWidthCents,
          pitchStability: report.pitchStability,
          scratchRatio: report.scratchRatio,
          volumeEvenness: report.volumeEvenness,
          notes: report.notes.slice(0, 64).map((n) => ({
            targetNote: n.targetNote,
            centsOff: Math.max(-1200, Math.min(1200, n.centsOff)),
            timingMs: n.timingMs,
            durationRatio: n.durationRatio,
            status: n.status,
          })),
        },
      });
      if (!res.enabled) {
        setAiErr(t("feature.disabled"));
      } else if (res.feedback) {
        setAiText(res.feedback);
      } else {
        setAiErr(t("ai.errFeedback"));
      }
    } catch {
      setAiErr(t("ai.errFeedback"));
    } finally {
      setAiLoading(false);
    }
  }

  const maxDur = report ? Math.max(1, report.durationSec) : 1;
  const minMidi = report?.frames.length ? Math.min(...report.frames.map((f) => f.midi)) - 2 : 55;
  const maxMidi = report?.frames.length ? Math.max(...report.frames.map((f) => f.midi)) + 2 : 80;
  const midiSpan = Math.max(6, maxMidi - minMidi);

  return (
    <div className="mt-4 space-y-4 rounded-2xl border border-white/10 bg-black/25 p-4">
      <audio ref={audioRef} src={audioUrl} className="hidden" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-gold">{t("ai.reportTitle")}</h3>
        <button type="button" onClick={runAnalyze} disabled={analyzing} className="btn btn-ghost !py-1.5 text-xs">
          {analyzing ? t("ai.analyzing") : report ? t("ai.reanalyze") : t("ai.analyzeBtn")}
        </button>
      </div>

      {report && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { l: t("ai.pitch"), v: report.pitchScore, c: "text-gold" },
              { l: t("ai.rhythm"), v: report.rhythmScore, c: "text-teal" },
              { l: t("ai.tone"), v: report.toneScore, c: "text-rose" },
            ].map((s) => (
              <div key={s.l} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className={`font-display text-2xl font-bold ${s.c}`}>{s.v}</div>
                <div className="text-[11px] text-muted">{s.l}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-muted">
            {report.targetCount > 0 && <span>{report.notes.length ? t("ai.compared", { a: report.notes.length, b: report.targetCount }) : t("ai.noMatch")}</span>}
            {report.tempoBpm && (
              <span>
                {t("ai.tempo")}: <b className="text-cream">{report.tempoBpm} BPM</b>
              </span>
            )}
            <span>
              {t("ai.vibrato")}: <b className="text-cream">{report.vibratoRateHz ? `${report.vibratoRateHz} Hz (±${report.vibratoWidthCents}c)` : "–"}</b>
            </span>
            <span>
              {t("ai.stability")}: <b className="text-cream">{report.pitchStability}%</b>
            </span>
            <span>
              {t("ai.evenness")}: <b className="text-cream">{report.volumeEvenness}%</b>
            </span>
            <span>
              {t("ai.scratch")}: <b className="text-cream">{Math.round(report.scratchRatio * 100)}%</b>
            </span>
          </div>

          {tips && <AdviceList advice={tips.advice} />}
          {tips && tips.weak.length > 0 && (
            <p className="text-sm">
              <b className="text-gold">{t("rr.weak")}:</b> {tips.weak.map((w) => `${barsText(t, w)} (${w.score}%)`).join(" · ")}
            </p>
          )}

          {/* Pitch contour SVG */}
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0d0a12] p-2">
            <svg viewBox="0 0 600 130" className="h-32 w-full">
              {report.notes.map((n) => {
                const x = (n.expectedStart / maxDur) * 600;
                const w = Math.max(8, (n.expectedDur / maxDur) * 600);
                const y = 120 - ((n.targetMidi - minMidi) / midiSpan) * 105;
                const fill = n.status === "good" ? "#5fb3a144" : n.status === "warn" ? "#e2b45b44" : "#ef444444";
                return <rect key={n.index} x={x} y={y - 4} width={w} height={8} rx={3} fill={fill} />;
              })}
              {report.frames.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#e2b45b"
                  strokeWidth="2"
                  points={report.frames
                    .map((f) => `${((f.t / maxDur) * 600).toFixed(1)},${(120 - ((f.midi - minMidi) / midiSpan) * 105).toFixed(1)}`)
                    .join(" ")}
                />
              )}
            </svg>
          </div>

          {report.notes.length > 0 && (
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {report.notes.map((n) => (
                <div key={n.index} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        n.status === "good" ? "bg-teal" : n.status === "warn" ? "bg-gold" : "bg-red-500"
                      }`}
                    />
                    <b>{noteName(n.targetNote, lang)}</b>
                    <span className="text-muted">
                      {n.detectedMidi !== null ? `${n.centsOff > 0 ? "+" : ""}${n.centsOff}c · ${n.timingMs > 0 ? "+" : ""}${n.timingMs}ms` : t("ai.missed")}
                    </span>
                  </div>
                  {n.status !== "good" && (
                    <button type="button" onClick={() => playSlice(n.startTime, n.endTime)} className="text-gold underline hover:text-amber">
                      {t("ai.replaySlice")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Consent & AI Teacher Feedback */}
          <div className="space-y-2 border-t border-white/10 pt-3">
            <label className="flex items-start gap-2 text-xs text-muted">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#e2b45b]" />
              <span>{t("ai.consent")}</span>
            </label>
            <button type="button" onClick={askAI} disabled={!consent || aiLoading} className="btn btn-gold !py-2 text-xs disabled:opacity-45">
              {aiLoading ? t("ai.loadingFeedback") : t("ai.askTeacher")}
            </button>
            {aiErr && <p className="text-xs text-amber">{aiErr}</p>}
            {aiText && (
              <div className="whitespace-pre-wrap rounded-xl border border-gold/25 bg-gold/[0.06] p-3 text-sm leading-relaxed text-cream/90">
                {aiText}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
