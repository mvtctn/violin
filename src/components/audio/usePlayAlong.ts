"use client";
import { emptyStat, statsAfterSeek, type NoteStat } from "@/lib/audio/score-stats";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Ensemble,
  getAudioLatency,
  getMasterVolume,
  getReverbMix,
  getReverbRoom,
  onSampleProgress,
  onSampleState,
  preloadEnsembleSamples,
  setMasterVolume,
  setReverbMix,
  setReverbRoom,
  type Mix,
  type RoomId,
  type SampleState,
} from "@/lib/audio/engine";
import { Mic } from "@/lib/audio/pitch";
import { freqToNote, parseSeq, type Ev } from "@/lib/music";
import type { Song } from "@/content/songs";
import { useT } from "@/lib/i18n-client";

export const INSTR: { key: keyof Mix; tKey: string; short: string; icon: string; color: string }[] = [
  { key: "violin", tKey: "pa.violin", short: "Vn", icon: "violin", color: "#e2b45b" },
  { key: "viola", tKey: "pa.viola", short: "Va", icon: "wave", color: "#a78bfa" },
  { key: "piano", tKey: "pa.piano", short: "Pf", icon: "piano", color: "#6c8fe0" },
  { key: "cello", tKey: "pa.cello", short: "Vc", icon: "columns", color: "#c55d8a" },
  { key: "click", tKey: "pa.click", short: "Cl", icon: "metronome", color: "#5fb3a1" },
];

export const DEFAULT_MIX: Mix = { violin: true, viola: true, piano: true, cello: true, click: false };

export function formatTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function songDurationAt(song: Song, bpm: number) {
  return (song.measures.length * song.beatsPerBar * 60) / Math.max(1, bpm);
}

export type UsePlayAlongOpts = {
  song: Song;
  onScore?: (score: number) => void; // chỉ gọi khi máy chấm bằng micro
  onEnded?: (info: { scored: boolean; score: number | null }) => void;
  initialTempo?: number;
  initialMix?: Mix;
  onTempoChange?: (bpm: number) => void;
  onMixChange?: (mix: Mix) => void;
  onVolumeChange?: (vol: number) => void;
};

export function usePlayAlong({
  song,
  onScore,
  onEnded,
  initialTempo,
  initialMix,
  onTempoChange,
  onMixChange,
  onVolumeChange,
}: UsePlayAlongOpts) {
  const t = useT();
  const [tempo, setTempoState] = useState(initialTempo ?? song.bpm);
  const [mix, setMixState] = useState<Mix>(initialMix ?? DEFAULT_MIX);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [countingIn, setCountingIn] = useState(false);
  const [active, setActive] = useState(-1);
  const [elapsed, setElapsed] = useState(0);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [currentBar, setCurrentBar] = useState(1);
  const [beatPulse, setBeatPulse] = useState(0);
  const [useMic, setUseMicState] = useState(false);
  const [micErr, setMicErr] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [heardCents, setHeardCents] = useState<number>(0);
  const [hits, setHits] = useState<(boolean | null)[]>([]);
  /** Nốt đúng tên nhưng sai quãng tám: báo riêng để người học biết sửa ở đâu. */
  const [octaveMiss, setOctaveMiss] = useState<boolean[]>([]);
  const [result, setResult] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [sampleState, setSampleState] = useState<SampleState>("idle");
  const [samplePct, setSamplePct] = useState(0);
  const [useSamples, setUseSamples] = useState(true);
  const [room, setRoom] = useState<RoomId>(() => getReverbRoom());
  const [revMix, setRevMix] = useState<number>(() => Math.round(getReverbMix() * 100));
  const [volume, setVolumeState] = useState<number>(() => Math.round(getMasterVolume() * 100));

  const ens = useRef<Ensemble | null>(null);
  const mic = useRef<Mic | null>(null);
  const raf = useRef(0);
  const stats = useRef<NoteStat[]>([]);
  const lastScoreIdx = useRef(-1);
  const songRef = useRef(song);
  const tempoRef = useRef(tempo);
  const mixRef = useRef(mix);
  const onEndedRef = useRef(onEnded);
  const onScoreRef = useRef(onScore);

  songRef.current = song;
  tempoRef.current = tempo;
  mixRef.current = mix;
  onEndedRef.current = onEnded;
  onScoreRef.current = onScore;

  const events: Ev[] = useMemo(() => song.measures.flatMap((m) => parseSeq(m.n)), [song]);
  const notes = useMemo(() => events.filter((e) => e.note), [events]);
  const totalBeats = song.measures.length * song.beatsPerBar;
  const duration = songDurationAt(song, tempo);
  const progress = duration > 0 ? Math.max(0, Math.min(1, elapsed / duration)) : 0;

  useEffect(() => onSampleState(setSampleState), []);
  useEffect(() => onSampleProgress(setSamplePct), []);

  useEffect(() => {
    try {
      const savedRoom = localStorage.getItem("violit-reverb-room") as RoomId | null;
      if (savedRoom === "practice" || savedRoom === "hall" || savedRoom === "cathedral") {
        setRoom(savedRoom);
        void setReverbRoom(savedRoom);
      }
      const savedMix = localStorage.getItem("violit-reverb-mix");
      if (savedMix !== null) {
        const v = Math.max(0, Math.min(100, Number(savedMix)));
        if (Number.isFinite(v)) {
          setRevMix(v);
          setReverbMix(v / 100);
        }
      }
      const savedVol = localStorage.getItem("violit-master-vol");
      if (savedVol !== null) {
        const v = Math.max(0, Math.min(100, Number(savedVol)));
        if (Number.isFinite(v)) {
          setVolumeState(v);
          setMasterVolume(v / 100);
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  const stopLoop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
  }, []);

  const stop = useCallback(() => {
    stopLoop();
    ens.current?.stop();
    mic.current?.stop();
    mic.current = null;
    setPlaying(false);
    setPaused(false);
    setCountingIn(false);
    setActive(-1);
    setElapsed(0);
    setCurrentBeat(0);
    setCurrentBar(1);
    setHeard(null);
    setHeardCents(0);
    lastScoreIdx.current = -1;
  }, [stopLoop]);

  useEffect(() => () => stop(), [stop]);

  const finish = useCallback(
    (scored: boolean) => {
      stopLoop();
      ens.current?.stop();
      mic.current?.stop();
      mic.current = null;
      setPlaying(false);
      setPaused(false);
      setCountingIn(false);
      setActive(-1);
      setHeard(null);
      setFinished(true);
      const dur = songDurationAt(songRef.current, tempoRef.current);
      setElapsed(dur);
      setCurrentBeat(songRef.current.measures.length * songRef.current.beatsPerBar);
      setCurrentBar(songRef.current.measures.length);
      let score: number | null = null;
      if (scored) {
        // Loại bỏ các nốt bị tua/nhảy qua để không chấm sai oan
        const eligible = stats.current.filter((s) => !s.skipped);
        const h: (boolean | null)[] = stats.current.map((s) =>
          s.skipped ? null : s.total > 0 && s.match / s.total >= 0.3,
        );
        setHits(h);
        setOctaveMiss(stats.current.map((s, i) => h[i] === false && s.total > 0 && (s.match + s.octave) / s.total >= 0.3));
        if (eligible.length > 0) {
          const passed = eligible.filter((s) => s.total > 0 && s.match / s.total >= 0.3).length;
          score = Math.round((passed / eligible.length) * 100);
          setResult(score);
          onScoreRef.current?.(score);
        }
      }
      onEndedRef.current?.({ scored, score });
    },
    [stopLoop],
  );

  const startTickLoop = useCallback(() => {
    stopLoop();
    const tick = () => {
      const e = ens.current;
      const tl = e?.timeline;
      if (!e || !tl || !e.isPlaying()) return;
      const el = e.elapsed();
      const isCounting = el < 0;
      setCountingIn(isCounting);
      const clampedEl = Math.max(0, Math.min(tl.total, el));
      setElapsed(clampedEl);
      const beatVal = Math.max(0, clampedEl / tl.spb);
      setCurrentBeat(beatVal);
      setBeatPulse(Math.floor(el / tl.spb));
      setCurrentBar(e.barAt(clampedEl));

      let idx = -1;
      if (!isCounting) {
        for (let i = 0; i < tl.violin.length; i++) {
          if (el >= tl.violin[i].t && el < tl.violin[i].t + tl.violin[i].dur) {
            idx = i;
            break;
          }
        }
      }
      setActive(idx);

      const m = mic.current;
      if (m && !isCounting) {
        const p = m.read();
        const fn = p ? freqToNote(p.freq) : null;
        setHeard(fn ? fn.note : null);
        setHeardCents(fn ? fn.cents : 0);
        const compElapsed = el - getAudioLatency();
        let scoreIdx = idx;
        if (scoreIdx >= 0 && compElapsed < tl.violin[scoreIdx]?.t) {
          scoreIdx = tl.violin.findIndex((n) => compElapsed >= n.t && compElapsed < n.t + n.dur);
        }
        if (scoreIdx >= 0 && compElapsed > tl.violin[scoreIdx].t + 0.06) {
          const s = stats.current[scoreIdx];
          if (s && !s.skipped) {
            s.total++;
            const off = fn ? fn.midi - tl.violin[scoreIdx].midi : null;
            if (off === 0) s.match++;
            else if (off !== null && off % 12 === 0) s.octave++;
          }
          lastScoreIdx.current = scoreIdx;
        }
      } else if (m) {
        setHeard(null);
      }

      if (el > tl.total + 0.35) {
        finish(!!m);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [finish, stopLoop]);

  const start = useCallback(
    async (startAtSec = 0) => {
      stopLoop();
      ens.current?.stop();
      mic.current?.stop();
      mic.current = null;
      setResult(null);
      setFinished(false);
      setMicErr(null);

      let m: Mic | null = null;
      if (useMic) {
        try {
          m = new Mic();
          await m.start();
          mic.current = m;
        } catch {
          setMicErr(t("pa.micErr"));
          return;
        }
      }

      const e = (ens.current ??= new Ensemble());
      const tl = e.play(songRef.current, tempoRef.current, mixRef.current, startAtSec > 0 ? 0 : 1, useSamples, startAtSec);
      stats.current = tl.violin.map((n) => emptyStat(startAtSec > 0 && n.t < startAtSec));
      lastScoreIdx.current = -1;
      setHits(tl.violin.map(() => null));
      setOctaveMiss([]);
      setElapsed(Math.max(0, startAtSec));
      setCurrentBeat(startAtSec > 0 ? startAtSec / tl.spb : 0);
      setCurrentBar(e.barAt(startAtSec));
      setCountingIn(startAtSec === 0);
      setPlaying(true);
      setPaused(false);
      startTickLoop();
    },
    [startTickLoop, stopLoop, t, useMic, useSamples],
  );

  const pause = useCallback(() => {
    const e = ens.current;
    if (!e || !e.isPlaying()) return;
    stopLoop();
    e.pause();
    const el = Math.max(0, e.elapsed());
    setElapsed(el);
    if (e.timeline) {
      setCurrentBeat(el / e.timeline.spb);
      setCurrentBar(e.barAt(el));
    }
    setPlaying(false);
    setPaused(true);
    setCountingIn(false);
    setHeard(null);
  }, [stopLoop]);

  const resume = useCallback(() => {
    const e = ens.current;
    if (!e || !e.isPaused()) {
      void start(0);
      return;
    }
    e.resume();
    setPlaying(true);
    setPaused(false);
    setCountingIn(false);
    startTickLoop();
  }, [start, startTickLoop]);

  const togglePlay = useCallback(() => {
    if (playing) pause();
    else if (paused) resume();
    else void start(0);
  }, [pause, paused, playing, resume, start]);

  const seek = useCallback(
    (targetSec: number) => {
      const dur = songDurationAt(songRef.current, tempoRef.current);
      const clamped = Math.max(0, Math.min(dur, targetSec));
      const spb = 60 / Math.max(1, tempoRef.current);
      const e = ens.current;
      const tl = e?.timeline;

      if (tl && stats.current.length === tl.violin.length) {
        stats.current = statsAfterSeek(stats.current, tl.violin, e.elapsed(), clamped);
      }

      setFinished(false);
      setResult(null);
      setElapsed(clamped);
      setCurrentBeat(clamped / spb);
      setCurrentBar(Math.min(songRef.current.measures.length, Math.max(1, Math.floor(clamped / (songRef.current.beatsPerBar * spb)) + 1)));
      setCountingIn(false);

      if (tl) {
        let idx = -1;
        for (let i = 0; i < tl.violin.length; i++) {
          if (clamped >= tl.violin[i].t && clamped < tl.violin[i].t + tl.violin[i].dur) {
            idx = i;
            break;
          }
        }
        setActive(idx);
      }

      if (e && (e.isPlaying() || e.isPaused())) {
        e.seek(clamped);
        if (e.isPlaying()) startTickLoop();
      }
    },
    [startTickLoop],
  );

  const seekToBeat = useCallback(
    (beat: number) => {
      const spb = 60 / Math.max(1, tempoRef.current);
      seek(beat * spb);
    },
    [seek],
  );

  const changeTempo = useCallback(
    (bpm: number) => {
      const clamped = Math.max(Math.round(songRef.current.bpm * 0.5), Math.min(Math.round(songRef.current.bpm * 1.25), Math.round(bpm)));
      const oldSpb = 60 / Math.max(1, tempoRef.current);
      const beatPos = elapsed / oldSpb;
      setTempoState(clamped);
      tempoRef.current = clamped;
      onTempoChange?.(clamped);
      const e = ens.current;
      if (e && (e.isPlaying() || e.isPaused())) {
        const tl = e.setTempo(clamped);
        if (tl) {
          const newEl = Math.max(0, Math.min(tl.total, e.elapsed()));
          setElapsed(newEl);
          setCurrentBeat(newEl / tl.spb);
          setCurrentBar(e.barAt(newEl));
        }
        if (e.isPlaying()) startTickLoop();
      } else {
        const newSpb = 60 / clamped;
        setElapsed(beatPos * newSpb);
      }
    },
    [elapsed, onTempoChange, startTickLoop],
  );

  const toggleMix = useCallback(
    (k: keyof Mix) => {
      const next = { ...mixRef.current, [k]: !mixRef.current[k] };
      setMixState(next);
      mixRef.current = next;
      ens.current?.setMix(next);
      onMixChange?.(next);
    },
    [onMixChange],
  );

  const setUseMic = useCallback(
    (checked: boolean) => {
      setUseMicState(checked);
      if (checked && mixRef.current.violin) {
        const next = { ...mixRef.current, violin: false };
        setMixState(next);
        mixRef.current = next;
        ens.current?.setMix(next);
        onMixChange?.(next);
      }
    },
    [onMixChange],
  );

  const changeRoom = useCallback((r: RoomId) => {
    setRoom(r);
    void setReverbRoom(r);
    try {
      localStorage.setItem("violit-reverb-room", r);
    } catch {
      /* ignore */
    }
  }, []);

  const changeRevMix = useCallback((v: number) => {
    const c = Math.max(0, Math.min(100, Math.round(v)));
    setRevMix(c);
    setReverbMix(c / 100);
    try {
      localStorage.setItem("violit-reverb-mix", String(c));
    } catch {
      /* ignore */
    }
  }, []);

  const changeVolume = useCallback(
    (v: number) => {
      const c = Math.max(0, Math.min(100, Math.round(v)));
      setVolumeState(c);
      setMasterVolume(c / 100);
      onVolumeChange?.(c);
      try {
        localStorage.setItem("violit-master-vol", String(c));
      } catch {
        /* ignore */
      }
    },
    [onVolumeChange],
  );

  const bowTipKey =
    song.piano === "harpsichord"
      ? "pa.tipBaroque"
      : song.beatsPerBar === 3
        ? "pa.tipWaltz"
        : song.piano === "arpeggio"
          ? "pa.tipLegato"
          : "pa.tipSteady";
  const leftTipKey =
    song.difficulty === "Cơ bản"
      ? "pa.tipLeftBasic"
      : song.difficulty === "Sơ cấp"
        ? "pa.tipLeftElem"
        : song.difficulty === "Trung cấp"
          ? "pa.tipLeftInter"
          : "pa.tipLeftAdv";

  const curNote = active >= 0 ? notes[active]?.note ?? null : null;
  const nextIndex = useMemo(() => {
    const startIdx = active >= 0 ? active + 1 : 0;
    for (let i = startIdx; i < notes.length; i++) {
      if (notes[i]?.note) return i;
    }
    return -1;
  }, [active, notes]);
  const nextNote = nextIndex >= 0 ? notes[nextIndex]?.note ?? null : null;

  return {
    events,
    notes,
    totalBeats,
    duration,
    tempo,
    setTempo: changeTempo,
    mix,
    toggleMix,
    playing,
    paused,
    countingIn,
    active,
    nextIndex,
    elapsed,
    progress,
    currentBeat,
    currentBar,
    beatPulse,
    curNote,
    nextNote,
    useMic,
    setUseMic,
    micErr,
    heard,
    heardCents,
    hits,
    octaveMiss,
    result,
    finished,
    sampleState,
    samplePct,
    useSamples,
    setUseSamples,
    preloadSamples: preloadEnsembleSamples,
    room,
    changeRoom,
    revMix,
    changeRevMix,
    volume,
    changeVolume,
    bowTip: t(bowTipKey),
    leftTip: t(leftTipKey),
    start,
    pause,
    resume,
    togglePlay,
    stop,
    seek,
    seekToBeat,
  };
}
