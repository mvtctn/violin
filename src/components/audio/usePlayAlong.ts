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
  preloadSamples,
  setMasterVolume,
  setReverbMix,
  setReverbRoom,
  songNeeds,
  type Mix,
  type RoomId,
  type SampleState,
} from "@/lib/audio/engine";
import { advise, barNotes, skillScores, weakBars, type Advice, type BarNote, type BarRange } from "@/lib/audio/advice";
import { DEFAULT_STYLE, getStyle, setStyle, type Style } from "@/lib/audio/expression";
import { gradeNote, gradeRun, skippedAfterSeek, type Grade, type GradeLevel, type NoteResult, type PitchSample } from "@/lib/audio/grade";
import { Mic } from "@/lib/audio/pitch";
import { createPlayhead } from "@/lib/audio/playhead";
import { getLevel, getMicDelay, setLevel as saveLevel, toConcert } from "@/lib/audio/tuning";
import { api } from "@/lib/client";
import { freqToNote, parseSeq, type Ev } from "@/lib/music";
import type { Song, SongInfo } from "@/content/songs";
import { barCount } from "@/lib/song-length";
import { useT } from "@/lib/i18n-client";
import { useWakeLock } from "@/lib/use-wake-lock";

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
  const [playhead] = useState(createPlayhead);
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
  const [style, setStyleState] = useState<Style>(DEFAULT_STYLE);
  const [volume, setVolumeState] = useState<number>(() => Math.round(getMasterVolume() * 100));

  const ens = useRef<Ensemble | null>(null);
  const mic = useRef<Mic | null>(null);
  const raf = useRef(0);
  const hiddenTimer = useRef(0);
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
  /** Tốc độ của lượt đang phát; khác `tempoRef` trong lúc còn kéo thanh tốc độ. */
  const liveTempo = useRef(tempo);
  const tempoTimer = useRef(0);
  const flushTempo = useRef<() => void>(() => {});
  /** Tăng mỗi lần chơi/dừng, để lượt đang chờ mở micro biết mình đã bị thay. */
  const run = useRef(0);
  const onTempoChangeRef = useRef(onTempoChange);
  const onEndedRef = useRef(onEnded);
  const onScoreRef = useRef(onScore);

  songRef.current = song;
  practiceRef.current = practice;
  levelRef.current = level;
  tempoRef.current = tempo;
  mixRef.current = mix;
  onTempoChangeRef.current = onTempoChange;
  onEndedRef.current = onEnded;
  onScoreRef.current = onScore;

  const events: Ev[] = useMemo(() => song.measures.flatMap((m) => parseSeq(m.n)), [song]);
  const notes = useMemo(() => events.filter((e) => e.note), [events]);
  const totalBeats = song.measures.length * song.beatsPerBar;
  const duration = songDurationAt(song, tempo);

  useWakeLock(playing);

  useEffect(() => onSampleState(setSampleState), []);
  useEffect(() => onSampleProgress(setSamplePct), []);

  useEffect(() => {
    setLevelState(getLevel());
    setStyleState(getStyle());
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
    window.clearTimeout(hiddenTimer.current);
    raf.current = 0;
  }, []);

  const stop = useCallback(() => {
    run.current++;
    flushTempo.current();
    stopLoop();
    ens.current?.stop();
    mic.current?.stop();
    mic.current = null;
    setPlaying(false);
    setPaused(false);
    setCountingIn(false);
    setActive(-1);
    playhead.set(0);
    setHeard(null);
    setHeardCents(0);
  }, [playhead, stopLoop]);

  useEffect(() => () => stop(), [stop]);

  const finish = useCallback(
    (scored: boolean) => {
      flushTempo.current();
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
      playhead.set(songRef.current.measures.length * songRef.current.beatsPerBar);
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
    [playhead, stopLoop],
  );

  const startTickLoop = useCallback(() => {
    stopLoop();
    let at = 0;
    let heardAt = 0;
    // Trang bị che thì trình duyệt ngừng khung hình: vẫn phải biết hết bài để chuyển bài
    const next = () => {
      if (document.hidden) hiddenTimer.current = window.setTimeout(tick, 500);
      else raf.current = requestAnimationFrame(tick);
    };
    const tick = () => {
      const e = ens.current;
      const tl = e?.timeline;
      if (!e || !tl || !e.isPlaying()) return;
      const el = e.elapsed();
      // Màn hình bị che và không chấm điểm: chỉ canh lúc hết bài, dành máy cho âm thanh
      if (document.hidden && !mic.current && el <= tl.total + 0.35) {
        next();
        return;
      }
      const isCounting = el < 0;
      setCountingIn(isCounting);
      const clampedEl = Math.max(0, Math.min(tl.total, el));
      playhead.set(clampedEl / tl.spb);
      setBeatPulse(Math.floor(el / tl.spb));

      while (at < tl.violin.length && el >= tl.violin[at].t + tl.violin[at].dur) at++;
      setActive(!isCounting && at < tl.violin.length && el >= tl.violin[at].t ? at : -1);

      const m = mic.current;
      // `el` đã trừ độ trễ loa, chỉ còn phần của micro
      const lag = m ? (getMicDelay() ?? 0) : 0;
      if (m && !isCounting) {
        const p = m.read();
        const fn = p ? freqToNote(toConcert(p.freq)) : null;
        const now = performance.now();
        if (now - heardAt >= 100) {
          heardAt = now;
          setHeard(fn ? fn.note : null);
          setHeardCents(fn ? fn.cents : 0);
        }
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
      next();
    };
    next();
  }, [finish, playhead, stopLoop]);

  useEffect(() => {
    const onVisible = () => {
      if (ens.current?.isPlaying()) startTickLoop();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [startTickLoop]);

  /** Áp tốc độ vừa chọn vào lượt đang phát, giữ nguyên chỗ đang nghe. */
  const applyTempo = useCallback(() => {
    if (!tempoTimer.current) return;
    window.clearTimeout(tempoTimer.current);
    tempoTimer.current = 0;
    const bpm = tempoRef.current;
    if (!practiceRef.current) onTempoChangeRef.current?.(bpm);
    const e = ens.current;
    if (!e || (!e.isPlaying() && !e.isPaused())) return;
    const scale = liveTempo.current / bpm;
    liveTempo.current = bpm;
    samples.current = samples.current.map((s) => ({ ...s, t: s.t * scale }));
    floor.current *= scale;
    const tl = e.setTempo(bpm);
    if (tl) playhead.set(Math.max(0, Math.min(tl.total, e.elapsed())) / tl.spb);
    if (e.isPlaying()) startTickLoop();
  }, [playhead, startTickLoop]);
  flushTempo.current = applyTempo;

  const start = useCallback(
    async (startAtSec = 0) => {
      const mine = ++run.current;
      flushTempo.current();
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
          // Trong lúc chờ cấp quyền micro, người dùng đã bấm lại hoặc rời bài
          if (mine !== run.current) return m.stop();
          mic.current = m;
        } catch {
          if (mine !== run.current) return;
          setMicErr(t("pa.micErr"));
          return;
        }
      }

      const e = (ens.current ??= new Ensemble());
      liveTempo.current = tempoRef.current;
      const tl = e.play(songRef.current, tempoRef.current, mixRef.current, startAtSec > 0 ? 0 : 1, useSamples, startAtSec);
      samples.current = [];
      floor.current = startAtSec > 0 ? startAtSec : -Infinity;
      graded.current = 0;
      skipped.current = tl.violin.map((n) => startAtSec > 0 && n.t < startAtSec);
      setMarks([]);
      playhead.set(Math.max(0, startAtSec) / tl.spb);
      setCountingIn(startAtSec === 0);
      setPlaying(true);
      setPaused(false);
      startTickLoop();
    },
    [playhead, startTickLoop, stopLoop, t, useMic, useSamples],
  );

  const pause = useCallback(() => {
    const e = ens.current;
    if (!e || !e.isPlaying()) return;
    stopLoop();
    e.pause();
    if (e.timeline) playhead.set(Math.max(0, e.elapsed()) / e.timeline.spb);
    setPlaying(false);
    setPaused(true);
    setCountingIn(false);
    setHeard(null);
  }, [playhead, stopLoop]);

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
    else {
      // Đã tua trước khi bấm phát thì phát từ chỗ đó; hết bài thì phát lại từ đầu
      const sec = (playhead.get() * 60) / Math.max(1, tempoRef.current);
      void start(sec < songDurationAt(songRef.current, tempoRef.current) - 0.1 ? sec : 0);
    }
  }, [pause, paused, playhead, playing, resume, start]);

  const seek = useCallback(
    (targetSec: number) => {
      flushTempo.current();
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
      playhead.set(clamped / spb);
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
    [playhead, startTickLoop],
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
      setTempoState(clamped);
      tempoRef.current = clamped;
      // Mỗi lần đổi là phát lại cả dàn nhạc: đợi ngón tay kéo chậm lại rồi mới đổi, không thì tiếng vỡ và máy khựng
      window.clearTimeout(tempoTimer.current);
      tempoTimer.current = window.setTimeout(applyTempo, 140);
    },
    [applyTempo],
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

  const changeStyle = useCallback((patch: Partial<Style>) => {
    setStyle({ ...getStyle(), ...patch });
    setStyleState(getStyle());
    ens.current?.restyle();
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
    playhead,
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
    preloadSamples: () => preloadSamples(songNeeds(songRef.current)),
    room,
    changeRoom,
    revMix,
    changeRevMix,
    style,
    changeStyle,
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
