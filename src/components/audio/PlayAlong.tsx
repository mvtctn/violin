"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RoomId } from "@/lib/audio/engine";
import { noteName } from "@/lib/music";
import type { Song } from "@/content/songs";
import { barsLabel } from "@/lib/song-length";
import { useLang, useT } from "@/lib/i18n-client";
import { computeStaffLayout, Fingerboard, NoteBadge, Staff } from "../MusicArt";
import { Icon } from "../art/Icons";
import { MicSettings } from "./MicSettings";
import { barsText, noteMark, RunReport } from "./RunReport";
import { useFollowPlayhead } from "./useFollowPlayhead";
import { INSTR, usePlayAlong } from "./usePlayAlong";

/** Hòa tấu gọn dùng trong trang bài học (chế độ `compact` hoặc đầy đủ). */
export function PlayAlong({ song, onScore, compact }: { song: Song; onScore?: (score: number, extra?: { self?: boolean }) => void; compact?: boolean }) {
  const t = useT();
  const lang = useLang();
  const staffWrap = useRef<HTMLDivElement>(null);
  // Điểm cả bài cao nhất, chờ người học xem xong kết quả rồi tự bấm nộp
  const [best, setBest] = useState<number | null>(null);
  const pa = usePlayAlong({ song, onScore: (s) => setBest((b) => Math.max(b ?? 0, s)) });
  const marks = useMemo(() => pa.marks.map(noteMark), [pa.marks]);

  const moving = pa.playing || pa.paused;
  useFollowPlayhead(staffWrap, useMemo(() => computeStaffLayout(pa.events, song.beatsPerBar), [pa.events, song.beatsPerBar]), pa.playhead, moving);

  const barRef = useRef<HTMLDivElement>(null);
  const { playhead, totalBeats } = pa;
  useEffect(() => {
    const draw = () => {
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, playhead.get() / Math.max(1, totalBeats))})`;
    };
    draw();
    return playhead.subscribe(draw);
  }, [playhead, totalBeats]);

  const cur = pa.curNote;

  return (
    <div className="card overflow-hidden">
      <div className="relative border-b border-white/5 bg-gradient-to-r from-gold/10 via-rose/10 to-transparent p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="chip mb-2">{t(`tier.${song.difficulty}`)}</div>
            <h3 className="font-display text-2xl">{song.title}</h3>
            <p className="text-sm text-muted">
              {song.composer} · {song.beatsPerBar}/4 · {barsLabel(song, lang === "en")}
            </p>
            {!compact && <p className="mt-2 max-w-xl text-sm text-cream/80">{song.description}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (pa.sampleState === "idle") void pa.preloadSamples();
                else pa.setUseSamples((v) => !v);
              }}
              className={`chip !px-3 !py-1.5 text-xs transition ${pa.useSamples && pa.sampleState === "ready" ? "!border-teal/50 !bg-teal/15 !text-teal" : "hover:bg-white/10"}`}
              title={t("pa.samplesHint")}
            >
              {pa.sampleState === "loading"
                ? t("pa.samplesLoading", { pct: pa.samplePct })
                : pa.useSamples && pa.sampleState === "ready"
                  ? t("pa.samplesReady")
                  : pa.useSamples && pa.sampleState === "idle"
                    ? t("pa.samplesIdle")
                    : t("pa.synth")}
            </button>
            {INSTR.slice(0, 4).map((i) => (
              <div
                key={i.key}
                className="grid h-12 w-12 place-items-center rounded-2xl transition"
                style={{
                  background: pa.mix[i.key] ? i.color + "30" : "#ffffff08",
                  color: i.color,
                  transform: pa.playing && pa.mix[i.key] && pa.beatPulse % 2 === (i.key === "cello" ? 0 : 1) ? "scale(1.12)" : "scale(1)",
                  opacity: pa.mix[i.key] ? 1 : 0.35,
                }}
                title={t(i.tKey)}
              >
                <Icon name={i.icon} className="h-6 w-6" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="mb-4 grid gap-2 rounded-xl border border-gold/20 bg-gold/[0.06] p-3.5 text-xs sm:grid-cols-2">
          <div className="flex gap-2">
            <Icon name="bow" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            <div>
              <span className="font-semibold text-gold">{t("pa.bowLabel")}: </span>
              <span className="text-cream/85">{pa.bowTip}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Icon name="finger" className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            <div>
              <span className="font-semibold text-teal">{t("pa.leftLabel")}: </span>
              <span className="text-cream/85">{pa.leftTip}</span>
            </div>
          </div>
        </div>
        <div ref={staffWrap} className="thin-scroll overflow-x-auto rounded-xl bg-black/20 px-2">
          <Staff events={pa.events} marks={marks} firstBar={(pa.practice?.from ?? 0) + 1} active={pa.active} beatsPerBar={song.beatsPerBar} playhead={moving ? pa.playhead : null} onSeekBeat={pa.seekToBeat} className="h-36" />
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div ref={barRef} className="h-full origin-left bg-gradient-to-r from-gold to-rose" />
        </div>

        <div className="mt-4 grid items-center gap-4 md:grid-cols-[1fr_220px]">
          <Fingerboard note={cur ?? pa.notes[0]?.note} className="w-full" />
          <div className="text-center">
            <div className="text-xs tracking-widest text-muted uppercase">{t("pa.current")}</div>
            <div className="font-display text-5xl text-gold">{cur ? noteName(cur, lang) : "–"}</div>
            {cur && <NoteBadge note={cur} />}
            {pa.useMic && pa.playing && (
              <div className="mt-2 text-sm text-muted">
                {t("pa.heard")}: <b className="text-cream">{pa.heard ? `${noteName(pa.heard, lang)} (${pa.heard})` : "…"}</b>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]">
          <div className="flex flex-wrap gap-2">
            {INSTR.map((i) => (
              <button key={i.key} onClick={() => pa.toggleMix(i.key)} className={`chip !px-3 !py-1.5 text-sm transition ${pa.mix[i.key] ? "" : "opacity-45"}`} style={pa.mix[i.key] ? { background: i.color + "33", borderColor: i.color + "88" } : undefined}>
                <Icon name={i.icon} className="h-4 w-4" /> {t(i.tKey)} {pa.mix[i.key] ? t("pa.on") : t("pa.off")}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-3 text-sm">
              <span className="text-muted">{t("pa.tempo")}</span>
              <input type="range" min={Math.round(song.bpm * 0.5)} max={Math.round(song.bpm * 1.25)} value={pa.tempo} onChange={(e) => pa.setTempo(Number(e.target.value))} className="accent-[#e2b45b]" />
              <b className="w-20 tabular-nums">{pa.tempo} BPM</b>
            </label>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-muted">{t("pa.room")}:</span>
            <select
              value={pa.room}
              onChange={(e) => pa.changeRoom(e.target.value as RoomId)}
              className="rounded-lg border border-white/15 bg-night px-2 py-1 text-xs text-cream"
            >
              <option value="practice">{t("pa.roomPractice")}</option>
              <option value="hall">{t("pa.roomHall")}</option>
              <option value="cathedral">{t("pa.roomCathedral")}</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">{t("pa.reverbMix")}:</span>
            <input type="range" min={0} max={100} value={pa.revMix} onChange={(e) => pa.changeRevMix(Number(e.target.value))} className="w-24 accent-[#5fb3a1]" />
            <b className="w-9 text-right text-cream/90 tabular-nums">{pa.revMix}%</b>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {pa.playing ? (
            <button onClick={pa.stop} className="btn btn-ghost">
              <Icon name="stop" className="h-4 w-4" /> {t("pa.stop")}
            </button>
          ) : (
            <button onClick={() => void pa.start(0)} className="btn btn-gold">
              <Icon name="play" className="h-4 w-4" /> {pa.useMic ? t("pa.playScore") : t("pa.play")}
            </button>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={pa.useMic}
              disabled={pa.playing}
              onChange={(e) => pa.setUseMic(e.target.checked)}
              className="accent-[#e2b45b]"
            />
            {t("pa.mic")}
          </label>
        </div>
        {pa.useMic && (
          <details className="mt-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm">
            <summary className="cursor-pointer py-1">
              {t("mic.level")}: <b className="text-gold">{t(`mic.${pa.level}`)}</b>
            </summary>
            <div className="pt-2 pb-1">
              <MicSettings level={pa.level} onLevel={pa.setLevel} busy={pa.playing} />
            </div>
          </details>
        )}
        {pa.practice && !pa.report && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="chip !border-gold/40 !text-gold">{t("rr.practising", { r: barsText(t, pa.practice) })}</span>
            <button type="button" onClick={() => pa.practiceBars(null)} className="btn btn-ghost !px-3 !py-1.5 text-xs">
              {t("rr.full")}
            </button>
          </div>
        )}
        {pa.micErr && <p className="mt-3 rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">{pa.micErr}</p>}

        {pa.finished && (
          <div className="animate-fade-up mt-5 rounded-2xl bg-white/5 p-4">
            {pa.report ? (
              <>
                <RunReport report={pa.report} noteNames={pa.notes.map((n) => n.note ?? "")} practice={pa.practice} onPractice={pa.practiceBars} />
                {onScore && best !== null && (
                  <button type="button" className="btn btn-gold mt-4" onClick={() => onScore(best)}>
                    {t("rr.submit", { n: best })}
                  </button>
                )}
              </>
            ) : pa.practice ? (
              <p>{t("pa.done")}</p>
            ) : onScore ? (
              <div>
                <p className="mb-3">{t("pa.self")}</p>
                <div className="btn-row flex flex-wrap gap-2">
                  <button className="btn btn-gold" onClick={() => onScore(90, { self: true })}>
                    {t("pa.well")}
                  </button>
                  <button className="btn btn-ghost" onClick={() => onScore(70, { self: true })}>
                    {t("pa.ok")}
                  </button>
                  <button className="btn btn-ghost" onClick={() => onScore(40, { self: true })}>
                    {t("pa.more")}
                  </button>
                </div>
                <p className="mt-2 text-xs text-muted">{t("pa.tipMic")}</p>
              </div>
            ) : (
              <p>{t("pa.done")}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
