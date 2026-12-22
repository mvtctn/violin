"use client";
import { Mic, PLAYING_EVENT } from "@/lib/audio/pitch";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "violit_practice_timer_v1";
const IDLE_WARN_MS = 10 * 60 * 1000;
const IDLE_AUTO_PAUSE_MS = 60 * 1000;

export type ToolKind = "metronome" | "drone" | "recording" | "tuner" | "free";

type StoredTimer = {
  startedAt: number | null;
  accumulated: number; // seconds
  running: boolean;
  note: string;
  autoStart: boolean;
  /** Mở micro khi đồng hồ chạy: còn nghe tiếng đàn thì không tự tạm dừng. */
  listen: boolean;
  lastActiveAt: number;
  toolCounts: Record<string, number>;
};

const DEFAULT_STATE: StoredTimer = {
  startedAt: null,
  accumulated: 0,
  running: false,
  note: "",
  autoStart: true,
  listen: false,
  lastActiveAt: Date.now(),
  toolCounts: {},
};

function loadStored(): StoredTimer {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const p = JSON.parse(raw) as Partial<StoredTimer>;
    return {
      startedAt: typeof p.startedAt === "number" ? p.startedAt : null,
      accumulated: typeof p.accumulated === "number" && p.accumulated >= 0 ? p.accumulated : 0,
      running: Boolean(p.running && typeof p.startedAt === "number"),
      note: typeof p.note === "string" ? p.note.slice(0, 300) : "",
      autoStart: p.autoStart !== false,
      listen: p.listen === true,
      lastActiveAt: typeof p.lastActiveAt === "number" ? p.lastActiveAt : Date.now(),
      toolCounts: p.toolCounts && typeof p.toolCounts === "object" ? p.toolCounts : {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function saveStored(s: StoredTimer) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function formatMmSs(totalSecs: number): string {
  const s = Math.max(0, Math.floor(totalSecs));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

type CtxValue = {
  secs: number;
  running: boolean;
  note: string;
  autoStart: boolean;
  listen: boolean;
  listenError: boolean;
  idleWarning: boolean;
  primaryKind: "free" | "tuner" | "metronome";
  setNote: (v: string) => void;
  setAutoStart: (v: boolean) => void;
  setListen: (v: boolean) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  notifyToolActive: (kind: ToolKind) => void;
  confirmStillPracticing: () => void;
};

const TimerCtx = createContext<CtxValue | null>(null);

export function PracticeTimerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredTimer>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [idleWarning, setIdleWarning] = useState(false);
  const idleWarnedAt = useRef<number | null>(null);

  useEffect(() => {
    const init = loadStored();
    setState(init);
    setNowMs(Date.now());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveStored(state);
  }, [state, hydrated]);

  // Listen to storage sync across tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setState(loadStored());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Tiếng đàn nghe qua micro (lên dây, chấm điểm hoặc ô "nghe tiếng đàn") tính là đang tập
  useEffect(() => {
    if (!state.running) return;
    const onPlaying = () => {
      idleWarnedAt.current = null;
      setIdleWarning(false);
      setState((prev) => (prev.running ? { ...prev, lastActiveAt: Date.now() } : prev));
    };
    window.addEventListener(PLAYING_EVENT, onPlaying);
    return () => window.removeEventListener(PLAYING_EVENT, onPlaying);
  }, [state.running]);

  const [listenError, setListenError] = useState(false);
  useEffect(() => {
    if (!state.running || !state.listen) return;
    const mic = new Mic();
    let off = false;
    let poll = 0;
    mic.start().then(
      () => {
        if (off) mic.stop();
        else {
          setListenError(false);
          poll = window.setInterval(() => mic.read(), 1000); // cần cho trình duyệt không có AudioWorklet
        }
      },
      () => {
        if (off) return;
        setListenError(true);
        setState((prev) => ({ ...prev, listen: false }));
      },
    );
    return () => {
      off = true;
      clearInterval(poll);
      mic.stop();
    };
  }, [state.running, state.listen]);

  // Tick every 500ms while running + idle detection
  useEffect(() => {
    if (!state.running) {
      setIdleWarning(false);
      idleWarnedAt.current = null;
      return;
    }
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now - state.lastActiveAt >= IDLE_WARN_MS) {
        if (!idleWarnedAt.current) {
          idleWarnedAt.current = now;
          setIdleWarning(true);
        } else if (now - idleWarnedAt.current >= IDLE_AUTO_PAUSE_MS) {
          // Auto-pause and subtract idle duration
          setState((prev) => {
            if (!prev.running || !prev.startedAt) return prev;
            const effectiveEnd = Math.max(prev.startedAt, prev.lastActiveAt);
            const elapsed = Math.floor((effectiveEnd - prev.startedAt) / 1000);
            return {
              ...prev,
              running: false,
              startedAt: null,
              accumulated: prev.accumulated + Math.max(0, elapsed),
            };
          });
          setIdleWarning(false);
          idleWarnedAt.current = null;
        }
      }
    }, 500);
    return () => clearInterval(id);
  }, [state.running, state.lastActiveAt]);

  const secs =
    state.accumulated +
    (state.running && state.startedAt ? Math.max(0, Math.floor((nowMs - state.startedAt) / 1000)) : 0);

  const start = useCallback(() => {
    const now = Date.now();
    idleWarnedAt.current = null;
    setIdleWarning(false);
    setState((prev) => (prev.running ? prev : { ...prev, running: true, startedAt: now, lastActiveAt: now }));
    setNowMs(now);
  }, []);

  const pause = useCallback(() => {
    const now = Date.now();
    idleWarnedAt.current = null;
    setIdleWarning(false);
    setState((prev) => {
      if (!prev.running || !prev.startedAt) return prev;
      const elapsed = Math.max(0, Math.floor((now - prev.startedAt) / 1000));
      return { ...prev, running: false, startedAt: null, accumulated: prev.accumulated + elapsed, lastActiveAt: now };
    });
  }, []);

  const reset = useCallback(() => {
    idleWarnedAt.current = null;
    setIdleWarning(false);
    setState((prev) => ({
      ...prev,
      running: false,
      startedAt: null,
      accumulated: 0,
      note: "",
      lastActiveAt: Date.now(),
      toolCounts: {},
    }));
  }, []);

  const setNote = useCallback((v: string) => {
    setState((prev) => ({ ...prev, note: v.slice(0, 300), lastActiveAt: Date.now() }));
  }, []);

  const setAutoStart = useCallback((v: boolean) => {
    setState((prev) => ({ ...prev, autoStart: v }));
  }, []);

  const setListen = useCallback((v: boolean) => {
    setListenError(false);
    setState((prev) => ({ ...prev, listen: v }));
  }, []);

  const notifyToolActive = useCallback((kind: ToolKind) => {
    const now = Date.now();
    idleWarnedAt.current = null;
    setIdleWarning(false);
    setState((prev) => {
      const nextCounts = { ...prev.toolCounts, [kind]: (prev.toolCounts[kind] ?? 0) + 1 };
      const shouldStart = prev.autoStart && !prev.running;
      return {
        ...prev,
        toolCounts: nextCounts,
        lastActiveAt: now,
        running: shouldStart ? true : prev.running,
        startedAt: shouldStart ? now : prev.startedAt,
      };
    });
    setNowMs(now);
  }, []);

  const confirmStillPracticing = useCallback(() => {
    idleWarnedAt.current = null;
    setIdleWarning(false);
    setState((prev) => ({ ...prev, lastActiveAt: Date.now() }));
  }, []);

  const counts = state.toolCounts;
  const primaryKind: "free" | "tuner" | "metronome" =
    (counts.metronome ?? 0) >= (counts.tuner ?? 0) && (counts.metronome ?? 0) > 0
      ? "metronome"
      : (counts.tuner ?? 0) > 0
        ? "tuner"
        : "free";

  return (
    <TimerCtx.Provider
      value={{
        secs,
        running: state.running,
        note: state.note,
        autoStart: state.autoStart,
        listen: state.listen,
        listenError,
        idleWarning,
        primaryKind,
        setNote,
        setAutoStart,
        setListen,
        start,
        pause,
        reset,
        notifyToolActive,
        confirmStillPracticing,
      }}
    >
      {children}
    </TimerCtx.Provider>
  );
}

export function usePracticeTimer() {
  const ctx = useContext(TimerCtx);
  if (!ctx) throw new Error("usePracticeTimer must be used inside PracticeTimerProvider");
  return ctx;
}
