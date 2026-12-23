"use client";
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
import { advise, barNotes, skillScores, weakBars, type Advice, type BarNote, type BarRange } from "@/lib/audio/advice";
import { gradeNote, gradeRun, skippedAfterSeek, type Grade, type GradeLevel, type NoteResult, type PitchSample } from "@/lib/audio/grade";
import { Mic } from "@/lib/audio/pitch";
import { getLevel, getMicDelay, setLevel as saveLevel, toConcert } from "@/lib/audio/tuning";
import { api } from "@/lib/client";
import { freqToNote, parseSeq, type Ev } from "@/lib/music";
import type { Song, SongInfo } from "@/content/songs";
import { barCount } from "@/lib/song-length";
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

export function songDurationAt(song: Pick<Song, "beatsPerBar"> & (Pick<Song, "measures"> | Pick<SongInfo, "bars">), bpm: number) {
  return (barCount(song) * song.beatsPerBar * 60) / Math.max(1, bpm);
}

/** Kết quả một lượt chơi có micro. `bars` đánh số theo cả bài, kể cả khi chỉ tập một đoạn. */
export type RunReport = Grade & { level: GradeLevel; advice: Advice[]; weak: BarRange[] };
export type Practice = { from: number; to: number };

/** Phần còn lại của độ trễ: loa do trình duyệt báo, micro do người dùng đo (nếu có). */
const inputLag = () => getAudioLatency() + (getMicDelay() ?? 0);

/** Bài nhạc chỉ gồm các ô đang tập. Bè viết sẵn không cắt được theo ô nên đoạn tập dùng đệm tự dựng. */
function cut(song: Song, range: Practice | null): Song {
  if (!range) return song;
  const measures = song.measures.slice(range.from, range.to + 1);
  return measures.length ? { ...song, measures, parts: undefined } : song;
}

/** Tốc độ khi tập một đoạn: chậm hơn 25%, không dưới mức thấp nhất của thanh tốc độ. */
const slower = (song: Song, bpm: number) => Math.max(Math.round(song.bpm * 0.5), Math.round(bpm * 0.75));

/** Lưu điểm từng ngón, nhịp và các ô yếu để trang chính gợi ý ôn. Hỏng mạng thì bỏ qua, không làm phiền lúc tập. */
function saveSkills(song: Song, notes: BarNote[], grade: Grade, weak: BarRange[], shift: number, advice: Advice[]) {
  if (advice.some((a) => a.key === "adv.noSound") || grade.notes.filter((r) => r.status !== "skipped").length < 3) return;
  const bars = song.measures.flatMap((_, bar) => {
    const v = notes.flatMap((n, i) => (n.bar === bar && grade.notes[i].status !== "skipped" ? [grade.notes[i].score] : []));
    return v.length ? [{ bar: bar + shift, score: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) }] : [];
  });
  void api("/api/skills", "POST", {
    items: skillScores(notes, grade.notes, grade.rhythm),
    ...(song.parts ? {} : { song: { id: song.id, bars, weak: weak.map(({ from, to }) => ({ from, to })) } }),
  }).catch(() => undefined);
}

export type UsePlayAlongOpts = {
  song: Song;
  onScore?: (score: number) => void; // chỉ gọi khi máy chấm bằng micro
  onEnded?: (info: { scored: boolean; score: number | null; practice: boolean }) => void;
  initialTempo?: number;
  initialMix?: Mix;
  onTempoChange?: (bpm: number) => void;
  onMixChange?: (mix: Mix) => void;
  onVolumeChange?: (vol: number) => void;
  /** Mở sẵn một đoạn để tập (số ô tính từ 0). */
  initialPractice?: Practice | null;
};

export function usePlayAlong({
  song: fullSong,
  onScore,
  onEnded,
  initialTempo,
  initialMix,
  onTempoChange,
  onMixChange,
  onVolumeChange,
  initialPractice,
}: UsePlayAlongOpts) {
  const t = useT();
  const [practice, setPractice] = useState<Practice | null>(initialPractice ?? null);
  const song = useMemo(() => cut(fullSong, practice), [fullSong, practice]);
  const [tempo, setTempoState] = useState(() => (initialPractice ? slower(fullSong, initialTempo ?? fullSong.bpm) : (initialTempo ?? fullSong.bpm)));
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
  const [level, setLevelState] = useState<GradeLevel>("easy");
  /** Kết quả từng nốt, điền dần trong lúc chơi. */
  const [marks, setMarks] = useState<(NoteResult | null)[]>([]);
  const [report, setReport] = useState<RunReport | null>(null);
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
  const samples = useRef<PitchSample[]>([]);
  const skipped = useRef<boolean[]>([]);
  const graded = useRef(0);
  /** Bỏ các lần đo của tiếng đàn trước lúc tua. */
  const floor = useRef(-Infinity);
  const levelRef = useRef<GradeLevel>("easy");
  const practiceRef = useRef(practice);
  const fullTempo = useRef<number | null>(initialPractice ? (initialTempo ?? fullSong.bpm) : null);
  const songRef = useRef(song);
  const tempoRef = useRef(tempo);
  const mixRef = useRef(mix);
  const onEndedRef = useRef(onEnded);
  const onScoreRef = useRef(onScore);

  songRef.current = song;
  practiceRef.current = practice;
  levelRef.current = level;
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
    setLevelState(getLevel());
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
      const mark = practiceRef.current;
      if (scored) {
        const notes = barNotes(songRef.current, 60 / tempoRef.current);
        const grade = gradeRun(notes, samples.current, { level: levelRef.current, skipped: skipped.current, calibrated: getMicDelay() !== null });
        const shift = mark?.from ?? 0;
        const weak = weakBars(notes, grade.notes).map((w) => ({ ...w, from: w.from + shift, to: w.to + shift }));
        const advice = advise(notes, grade.notes, levelRef.current);
        setMarks(grade.notes);
        setReport({ ...grade, level: levelRef.current, advice, weak });
        score = grade.score;
        setResult(score);
        saveSkills(songRef.current, notes, grade, weak, shift, advice);
        // Điểm của một đoạn tập không phải điểm cả bài
        if (score !== null && !mark) onScoreRef.current?.(score);
      }
      onEndedRef.current?.({ scored, score, practice: !!mark });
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
      // `el` đã trừ độ trễ loa, chỉ còn phần của micro
      const lag = m ? (getMicDelay() ?? 0) : 0;
      if (m && !isCounting) {
        const p = m.read();
        const fn = p ? freqToNote(toConcert(p.freq)) : null;
        setHeard(fn ? fn.note : null);
        setHeardCents(fn ? fn.cents : 0);
        // Chấm ngay các nốt vừa qua để tô màu trên khuông nhạc; cuối bài chấm lại toàn bộ
        const first = graded.current;
        while (graded.current < tl.violin.length && tl.violin[graded.current].t + tl.violin[graded.current].dur + lag + 0.12 < el) graded.current++;
        if (graded.current > first) {
          const fresh = Array.from({ length: graded.current - first }, (_, k) => (skipped.current[first + k] ? null : gradeNote(tl.violin, first + k, samples.current, levelRef.current)));
          setMarks((v) => {
            const next = tl.violin.map((_, i) => v[i] ?? null);
            fresh.forEach((r, k) => (next[first + k] = r));
            return next;
          });
        }
      } else if (m) {
        setHeard(null);
      }

      if (el > tl.total + 0.35 + lag) {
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
      setReport(null);
      setFinished(false);
      setMicErr(null);

      let m: Mic | null = null;
      if (useMic) {
        try {
          m = new Mic();
          m.onReading = (at, p) => {
            const e = ens.current;
            if (!e?.isPlaying()) return;
            const sec = at - e.startAt - inputLag();
            const last = samples.current[samples.current.length - 1];
            if (sec < floor.current || (last && sec <= last.t)) return;
            samples.current.push({ t: sec, midi: p ? 69 + 12 * Math.log2(toConcert(p.freq) / 440) : null });
          };
          await m.start();
          mic.current = m;
        } catch {
          setMicErr(t("pa.micErr"));
          return;
        }
      }

      const e = (ens.current ??= new Ensemble());
      const tl = e.play(songRef.current, tempoRef.current, mixRef.current, startAtSec > 0 ? 0 : 1, useSamples, startAtSec);
      samples.current = [];
      floor.current = startAtSec > 0 ? startAtSec : -Infinity;
      graded.current = 0;
      skipped.current = tl.violin.map((n) => startAtSec > 0 && n.t < startAtSec);
      setMarks([]);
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

      if (tl && skipped.current.length === tl.violin.length) {
        skipped.current = skippedAfterSeek(skipped.current, tl.violin, e.elapsed(), clamped);
        samples.current = samples.current.filter((s) => s.t < clamped);
        floor.current = clamped;
        const next = tl.violin.findIndex((n) => n.t >= clamped - 0.02);
        graded.current = next < 0 ? tl.violin.length : next;
        setMarks((v) => v.map((r, i) => (skipped.current[i] || tl.violin[i].t >= clamped - 0.02 ? null : r)));
      }

      setFinished(false);
      setResult(null);
      setReport(null);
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
      const scale = tempoRef.current / clamped;
      samples.current = samples.current.map((s) => ({ ...s, t: s.t * scale }));
      floor.current *= scale;
      tempoRef.current = clamped;
      if (!practiceRef.current) onTempoChange?.(clamped);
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

  /** Chỉ chơi các ô đã chọn, chậm lại; gọi với null để về cả bài và tốc độ cũ. */
  const practiceBars = useCallback(
    (range: Practice | null) => {
      stop();
      setFinished(false);
      setResult(null);
      setReport(null);
      setMarks([]);
      if (range && !practiceRef.current) {
        fullTempo.current = tempoRef.current;
        tempoRef.current = slower(fullSong, tempoRef.current);
      } else if (!range && fullTempo.current !== null) {
        tempoRef.current = fullTempo.current;
        fullTempo.current = null;
      }
      setTempoState(tempoRef.current);
      practiceRef.current = range;
      songRef.current = cut(fullSong, range);
      setPractice(range);
    },
    [fullSong, stop],
  );

  const setLevel = useCallback((l: GradeLevel) => {
    setLevelState(l);
    saveLevel(l);
  }, []);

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
    marks,
    report,
    level,
    setLevel,
    song,
    practice,
    practiceBars,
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
