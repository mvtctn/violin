"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Mix, RoomId } from "@/lib/audio/engine";
import { fingeringFor, noteName, STRINGS, stringLabel } from "@/lib/music";
import type { Song } from "@/content/songs";
import { useLang, useT } from "@/lib/i18n-client";
import { computeStaffLayout, Fingerboard, Staff } from "../MusicArt";
import { Icon } from "../art/Icons";
import { EnsembleSeekBar } from "./EnsembleSeekBar";
import type { LockedFeature } from "../SignInDialog";
import { MicSettings } from "./MicSettings";
import { StylePanel } from "./StylePanel";
import { barsText, noteMark, RunReport } from "./RunReport";
import { ScoreSheet } from "./ScoreSheet";
import { useFollowPlayhead } from "./useFollowPlayhead";
import { INSTR, usePlayAlong, type Practice } from "./usePlayAlong";

export type LoopMode = "off" | "one" | "all";

export function EnsemblePlayer({
  song,
  loopMode,
  onCycleLoop,
  onPrev,
  onNext,
  autoPlayToken,
  initialTempo,
  initialMix,
  onTempoChange,
  onMixChange,
  onVolumeChange,
  onPlayingStateChange,
  onOpenMobileList,
  onFocusSearch,
  isLastInList,
  onLocked,
  initialPractice,
  sheetOpen,
  onSheetOpen: setSheetOpen,
}: {
  song: Song;
  loopMode: LoopMode;
  onCycleLoop: () => void;
  onPrev: () => void;
  onNext: () => void;
  autoPlayToken: number;
  initialTempo?: number;
  initialMix?: Mix;
  onTempoChange?: (bpm: number) => void;
  onMixChange?: (mix: Mix) => void;
  onVolumeChange?: (vol: number) => void;
  onPlayingStateChange?: (playing: boolean) => void;
  onOpenMobileList: () => void;
  onFocusSearch: () => void;
  isLastInList: boolean;
  /** Có khi người nghe chưa đăng nhập: chức năng luyện tập gọi hàm này thay vì chạy. */
  onLocked?: (feature: LockedFeature) => void;
  /** Mở sẵn đoạn cần ôn (từ trang chính). */
  initialPractice?: Practice | null;
  /** Khung nhạc lớn; trang giữ trạng thái này để sang bài mới khung vẫn mở. */
  sheetOpen: boolean;
  onSheetOpen: (open: boolean) => void;
}) {
  const t = useT();
  const lang = useLang();
  const staffWrap = useRef<HTMLDivElement>(null);
  const autoPlayedRef = useRef(0);
  const nextTimerRef = useRef<number | null>(null);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [volOpen, setVolOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [showFb, setShowFb] = useState<boolean>(true);
  const [layoutMode, setLayoutMode] = useState<"fingerboard" | "balanced" | "score">("fingerboard");
  const [staffH, setStaffH] = useState<number | null>(null);
  const [hideRotateHint, setHideRotateHint] = useState(false);
  const dragRef = useRef<{ startY: number; startH: number } | null>(null);
  const staffBoxRef = useRef<HTMLDivElement>(null);
  const lastMutedVolRef = useRef(80);
  const prevSongIdRef = useRef(song.id);

  // Đọc chế độ bố cục & chiều cao khuông nhạc đã lưu từ localStorage (luôn hiện cần đàn mặc định!)
  useEffect(() => {
    try {
      const m = localStorage.getItem("violit-fb-layout");
      if (m === "fingerboard" || m === "balanced" || m === "score") setLayoutMode(m);
      const h = Number(localStorage.getItem("violit-staff-h"));
      if (Number.isFinite(h) && h >= 96 && h <= 280) setStaffH(h);
      if (localStorage.getItem("violit-hide-rotate-hint") === "1") setHideRotateHint(true);
    } catch {
      /* ignore */
    }
  }, []);

  const changeLayoutMode = (m: "fingerboard" | "balanced" | "score") => {
    setLayoutMode(m);
    setStaffH(null);
    setShowFb(true);
    try {
      localStorage.setItem("violit-fb-layout", m);
      localStorage.removeItem("violit-staff-h");
    } catch {
      /* ignore */
    }
  };

  const applyStaffH = (next: number) => {
    const clamped = Math.max(96, Math.min(280, Math.round(next)));
    setStaffH(clamped);
    try {
      localStorage.setItem("violit-staff-h", String(clamped));
    } catch {
      /* ignore */
    }
  };

  const startSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const curH = staffBoxRef.current?.getBoundingClientRect().height ?? 132;
    dragRef.current = { startY: e.clientY, startH: curH };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    // Đang kéo thì sửa thẳng chiều cao; buông tay mới lưu và vẽ lại trình phát
    const h = Math.max(96, Math.min(280, dragRef.current.startH + (e.clientY - dragRef.current.startY)));
    if (staffBoxRef.current) staffBoxRef.current.style.height = `${h}px`;
  };
  const endSplitDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag && Math.abs(e.clientY - drag.startY) >= 1) applyStaffH(staffBoxRef.current?.getBoundingClientRect().height ?? drag.startH);
  };

  const clearNextTimer = () => {
    if (nextTimerRef.current !== null) {
      window.clearInterval(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    setNextCountdown(null);
  };

  const handleEnded = ({ scored, practice }: { scored: boolean; score: number | null; practice: boolean }) => {
    const again = () => void pa.start(0);
    if (loopMode === "one" && !scored) {
      setTimeout(again, 150);
      return;
    }
    // Đang tập một đoạn, hoặc vừa có kết quả chấm để đọc: ở lại, trừ khi người dùng chọn lặp
    if (loopMode !== "one" && (practice || (loopMode === "off" && (scored || isLastInList)))) return;
    const go = loopMode === "one" ? again : onNext;

    if (scored) {
      let remain = 8;
      clearNextTimer();
      setNextCountdown(remain);
      nextTimerRef.current = window.setInterval(() => {
        remain--;
        if (remain <= 0) {
          clearNextTimer();
          go();
        } else {
          setNextCountdown(remain);
        }
      }, 1000);
    } else {
      onNext();
    }
  };

  const pa = usePlayAlong({
    song,
    initialTempo,
    initialMix,
    onTempoChange,
    onMixChange,
    onVolumeChange,
    onEnded: handleEnded,
    initialPractice,
  });
  const marks = useMemo(() => pa.marks.map(noteMark), [pa.marks]);
  useEffect(() => setReportOpen(!!pa.report && !pa.playing), [pa.report, pa.playing]);

  useEffect(() => () => clearNextTimer(), []);

  useEffect(() => {
    onPlayingStateChange?.(pa.playing);
  }, [pa.playing, onPlayingStateChange]);

  // Khi chuyển bài trong danh sách đang mở hoặc bấm Next/Prev → tự phát ngay (không tự phát lần đầu vào trang)
  useEffect(() => {
    if (autoPlayToken > 0 && autoPlayToken !== autoPlayedRef.current) {
      autoPlayedRef.current = autoPlayToken;
      clearNextTimer();
      void pa.start(0);
    } else if (prevSongIdRef.current !== song.id) {
      clearNextTimer();
    }
    prevSongIdRef.current = song.id;
  }, [autoPlayToken, song.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tự cuộn ngang khuông nhạc để giữ con trỏ ở ~1/3 bên trái khung nhìn
  const staffLayout = useMemo(() => computeStaffLayout(pa.events, song.beatsPerBar), [pa.events, song.beatsPerBar]);
  useFollowPlayhead(staffWrap, staffLayout, pa.playhead, pa.playing || pa.paused);

  const handlePrevBtn = () => {
    clearNextTimer();
    if ((pa.playhead.get() * 60) / pa.tempo > 3) {
      pa.seek(0);
    } else {
      onPrev();
    }
  };

  const handleNextBtn = () => {
    clearNextTimer();
    onNext();
  };

  const toggleMic = () => (onLocked ? onLocked("mic") : pa.setUseMic(!pa.useMic));
  const lockNote = onLocked ? (lang === "en" ? " (sign in to use)" : " (cần đăng nhập)") : "";

  // Phím tắt toàn trang (bỏ qua khi đang nhập liệu)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (reportOpen) {
        if (e.key === "Escape") setReportOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;

      if (e.key === " ") {
        e.preventDefault();
        clearNextTimer();
        pa.togglePlay();
      } else if (e.key === "ArrowLeft" && e.shiftKey) {
        e.preventDefault();
        handlePrevBtn();
      } else if (e.key === "ArrowRight" && e.shiftKey) {
        e.preventDefault();
        handleNextBtn();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        pa.seekToBeat(Math.max(0, pa.playhead.get() - song.beatsPerBar));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        pa.seekToBeat(Math.min(pa.totalBeats, pa.playhead.get() + song.beatsPerBar));
      } else if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        onCycleLoop();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        toggleMic();
      } else if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setSheetOpen(!sheetOpen);
      } else if (sheetOpen && (e.key === "/" || e.key === "?")) {
        return; // các phần này nằm dưới khung lớn
      } else if (e.key === "/") {
        e.preventDefault();
        onFocusSearch();
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === "Escape") {
        setSheetOpen(false);
        setSettingsOpen(false);
        setTipsOpen(false);
        setVolOpen(false);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Media Session API (nút điều khiển màn hình khóa & phím media bàn phím)
  useEffect(() => {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.composer,
      album: "Violit",
      artwork: [192, 512].map((n) => ({ src: `/icons/${n}`, sizes: `${n}x${n}`, type: "image/png" })),
    });
  }, [song.title, song.composer]);
  useEffect(() => {
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = pa.playing ? "playing" : pa.paused ? "paused" : "none";
  }, [pa.playing, pa.paused]);
  const mediaRef = useRef<Partial<Record<MediaSessionAction, (d: MediaSessionActionDetails) => void>>>({});
  mediaRef.current = {
    play: () => pa.togglePlay(),
    pause: () => pa.pause(),
    stop: () => pa.stop(),
    previoustrack: () => handlePrevBtn(),
    nexttrack: () => handleNextBtn(),
    seekto: (d) => {
      if (typeof d.seekTime === "number") pa.seek(d.seekTime);
    },
  };
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const actions = Object.keys(mediaRef.current) as MediaSessionAction[];
    const set = (a: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(a, fn);
      } catch {
        /* trình duyệt không có nút này */
      }
    };
    for (const a of actions) set(a, (d) => mediaRef.current[a]?.(d));
    return () => {
      for (const a of actions) set(a, null);
      navigator.mediaSession.playbackState = "none";
    };
  }, []);

  const cur = pa.curNote;
  const minTempo = Math.round(song.bpm * 0.5);
  const maxTempo = Math.round(song.bpm * 1.25);
  const loopLabel = loopMode === "one" ? t("pa.loopOne") : loopMode === "all" ? t("pa.loopAll") : t("pa.loopOff");
  const centsClamped = Math.max(-50, Math.min(50, pa.heardCents));

  // Dùng chung cho trình phát và khung nhạc lớn
  const seekBar = (
    <EnsembleSeekBar
      playhead={pa.playhead}
      totalBeats={pa.totalBeats}
      duration={pa.duration}
      totalBars={pa.song.measures.length}
      firstBar={(pa.practice?.from ?? 0) + 1}
      beatsPerBar={song.beatsPerBar}
      loading={pa.sampleState === "loading"}
      onSeek={pa.seek}
    />
  );
  const loopBtn = (
    <button
      type="button"
      onClick={onCycleLoop}
      title={loopLabel}
      aria-label={loopLabel}
      className={`hidden h-9 w-9 place-items-center rounded-full transition sm:grid ${
        loopMode !== "off" ? "bg-gold/15 text-gold" : "text-muted hover:bg-white/5 hover:text-cream"
      }`}
    >
      <Icon name={loopMode === "one" ? "repeatOne" : "repeat"} className="h-4 w-4" />
    </button>
  );
  const prevBtn = (
    <button
      type="button"
      onClick={handlePrevBtn}
      title={t("pa.prev")}
      aria-label={t("pa.prev")}
      className="grid h-11 w-11 place-items-center rounded-full text-cream/90 transition hover:bg-white/10 sm:h-10 sm:w-10"
    >
      <Icon name="prev" className="h-5 w-5" />
    </button>
  );
  const playBtn = (
    <button
      type="button"
      onClick={() => {
        clearNextTimer();
        pa.togglePlay();
      }}
      aria-label={pa.playing ? t("pa.pause") : pa.paused ? t("pa.resume") : t("pa.play")}
      title={pa.playing ? t("pa.pause") : pa.paused ? t("pa.resume") : t("pa.play")}
      className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#f5d48a] to-[#c98a2e] text-[#1b1206] shadow-lg shadow-gold/30 transition active:scale-95 xl:h-14 xl:w-14"
    >
      <Icon name={pa.playing ? "pause" : "play"} className="h-6 w-6" />
    </button>
  );
  const nextBtn = (
    <button
      type="button"
      onClick={handleNextBtn}
      title={t("pa.next")}
      aria-label={t("pa.next")}
      className="grid h-11 w-11 place-items-center rounded-full text-cream/90 transition hover:bg-white/10 sm:h-10 sm:w-10"
    >
      <Icon name="next" className="h-5 w-5" />
    </button>
  );
  const micBtn = (
    <button
      type="button"
      onClick={toggleMic}
      title={onLocked ? `${t("pa.micShort")}${lockNote}` : `${t("pa.micShort")} (${t("pa.micPauseHint")})`}
      aria-label={`${t("pa.micShort")}${lockNote}`}
      aria-pressed={pa.useMic}
      className={`relative grid h-11 w-11 place-items-center rounded-full border transition sm:h-9 sm:w-9 ${
        pa.useMic
          ? "border-rose/60 bg-rose/20 text-rose"
          : "border-white/10 bg-white/[0.03] text-muted hover:text-cream"
      }`}
    >
      <Icon name="mic" className="h-4 w-4" />
      {onLocked && <Icon name="lock" className="absolute -top-0.5 -right-0.5 h-3 w-3 text-gold" />}
    </button>
  );

  return (
    <div className={`card stage-card relative flex h-auto min-h-0 flex-col overflow-hidden max-xl:shrink xl:h-full xl:max-h-none ${onLocked ? "max-h-[700px] max-md:h-full" : "max-xl:h-full"}`}>
      {/* Row 1: Tiêu đề bản nhạc rõ ràng; nút điều khiển nằm hàng dưới trên mobile/tablet/Surface */}
      <div className="relative flex shrink-0 flex-col gap-2 border-b border-white/8 bg-white/[0.025] px-3 py-2.5 sm:px-4 tablet-fit:flex-row tablet-fit:items-center xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold leading-snug text-cream sm:text-lg xl:truncate">{song.title}</h2>
            {pa.practice && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-semibold text-gold">
                {t("rr.practising", { r: barsText(t, pa.practice) })}
                <button type="button" onClick={() => pa.practiceBars(null)} title={t("rr.full")} aria-label={t("rr.full")} className="grid h-5 w-5 place-items-center rounded-full hover:bg-gold/25">
                  <Icon name="x" className="h-3 w-3" />
                </button>
              </span>
            )}
            {pa.countingIn && (
              <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold">
                {t("pa.countIn")}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-muted tabular-nums xl:truncate">
            {song.composer} · {t(`tier.${song.difficulty}`)} · {song.beatsPerBar}/4 ·{song.excerpt ? (lang === "en" ? " Excerpt ·" : " Trích đoạn ·") : ""} {pa.tempo} BPM
          </p>
        </div>

        {/* Icon bật/tắt nhạc cụ + Tips + Cần đàn + Settings */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 tablet-fit:shrink-0 xl:shrink-0 xl:gap-1">
          {INSTR.map((i) => {
            const on = pa.mix[i.key];
            return (
              <button
                key={i.key}
                type="button"
                onClick={() => (onLocked ? onLocked("mix") : pa.toggleMix(i.key))}
                title={`${t(i.tKey)}: ${on ? t("pa.on") : t("pa.off")}${lockNote}`}
                aria-label={`${t(i.tKey)}: ${on ? t("pa.on") : t("pa.off")}${lockNote}`}
                aria-pressed={on}
                className="grid h-8 w-8 place-items-center rounded-lg border text-[10px] font-bold transition pointer-coarse:h-10 pointer-coarse:w-10"
                style={{
                  background: on ? i.color + "26" : "rgba(255,255,255,0.03)",
                  borderColor: on ? i.color + "70" : "rgba(255,255,255,0.08)",
                  color: on ? i.color : "rgba(184,171,155,0.45)",
                }}
              >
                <Icon name={i.icon} className="h-3.5 w-3.5" />
              </button>
            );
          })}

          <div className="mx-0.5 hidden h-5 w-px bg-white/10 sm:block" />

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              setTipsOpen(false);
              setSheetOpen(true);
            }}
            title={`${t("pa.sheet")} (F)`}
            aria-label={t("pa.sheet")}
            className="inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-2 text-[11px] font-semibold text-gold transition hover:bg-gold/20 pointer-coarse:h-10 pointer-coarse:min-w-10"
          >
            <Icon name="expand" className="h-4 w-4" />
            <span className="hidden md:inline">{t("pa.sheet")}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTipsOpen((v) => !v);
              setSettingsOpen(false);
            }}
            title={t("pa.tips")}
            aria-label={t("pa.tips")}
            aria-expanded={tipsOpen}
            className={`hidden h-8 w-8 place-items-center rounded-lg border transition sm:grid pointer-coarse:h-10 pointer-coarse:w-10 ${
              tipsOpen ? "border-gold/50 bg-gold/15 text-gold" : "border-white/10 bg-white/[0.03] text-muted hover:text-cream"
            }`}
          >
            <Icon name="bulb" className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowFb((v) => !v)}
            title={showFb ? t("pa.hideFb") : t("pa.showFb")}
            aria-label={showFb ? t("pa.hideFb") : t("pa.showFb")}
            className={`hidden h-8 items-center gap-1 rounded-lg border px-2 pointer-coarse:h-10 pointer-coarse:px-3 text-[11px] font-medium transition sm:inline-flex ${
              showFb ? "border-teal/40 bg-teal/12 text-teal" : "border-white/10 bg-white/[0.03] text-muted hover:text-cream"
            }`}
          >
            <Icon name="violin" className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShortcutsOpen((v) => !v)}
            title={t("pa.shortcuts")}
            aria-label={t("pa.shortcuts")}
            className="hidden h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-muted transition hover:text-cream lg:grid"
          >
            <Icon name="keyboard" className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen((v) => !v);
              setTipsOpen(false);
            }}
            title={t("pa.settings")}
            aria-label={t("pa.settings")}
            aria-expanded={settingsOpen}
            className={`grid h-8 w-8 place-items-center rounded-lg border transition pointer-coarse:h-10 pointer-coarse:w-10 ${
              settingsOpen ? "border-gold/50 bg-gold/15 text-gold" : "border-white/10 bg-white/[0.03] text-muted hover:text-cream"
            }`}
          >
            <Icon name="settings" className="h-4 w-4" />
          </button>
        </div>

        {/* Popover Mẹo kỹ thuật */}
        {tipsOpen && (
          <div className="absolute top-full right-3 z-30 mt-1.5 w-[min(360px,calc(100%-1.5rem))] rounded-2xl border border-gold/25 bg-[#17111d]/95 p-3.5 text-xs shadow-2xl backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between font-semibold text-gold">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="bulb" className="h-4 w-4" /> {t("pa.tips")}
              </span>
              <button type="button" onClick={() => setTipsOpen(false)} aria-label={t("e.close")} className="text-muted hover:text-cream">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <Icon name="bow" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <p className="text-cream/85">
                  <b className="text-gold">{t("pa.bowLabel")}: </b>
                  {pa.bowTip}
                </p>
              </div>
              <div className="flex gap-2">
                <Icon name="finger" className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                <p className="text-cream/85">
                  <b className="text-teal">{t("pa.leftLabel")}: </b>
                  {pa.leftTip}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Popover Tuỳ chỉnh (Phòng vang, nguồn âm, click, mẹo) */}
        {settingsOpen && (
          <div className="absolute top-full right-3 z-30 mt-1.5 w-[min(320px,calc(100%-1.5rem))] max-h-[min(60dvh,460px)] space-y-3 overflow-y-auto overscroll-contain tablet-fit:max-h-[42dvh] rounded-2xl border border-white/15 bg-[#17111d]/95 p-4 text-xs shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between font-semibold text-cream">
              <span>{t("pa.settings")}</span>
              <button type="button" onClick={() => setSettingsOpen(false)} aria-label={t("e.close")} className="text-muted hover:text-cream">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

            {onLocked ? (
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  onLocked("sound");
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left font-medium text-cream"
              >
                <span>{lang === "en" ? "Technique, room, and click" : "Kỹ thuật, phòng vang, gõ nhịp"}</span>
                <Icon name="lock" className="h-3.5 w-3.5 shrink-0 text-gold" />
              </button>
            ) : (
            <>
            <div className="space-y-1.5">
              <div className="text-muted">{t("pa.audioSource")}</div>
              <button
                type="button"
                onClick={() => {
                  if (pa.sampleState === "idle") void pa.preloadSamples();
                  else pa.setUseSamples((v) => !v);
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-medium transition ${
                  pa.useSamples && pa.sampleState === "ready"
                    ? "border-teal/45 bg-teal/15 text-teal"
                    : "border-white/10 bg-white/5 text-cream"
                }`}
              >
                <span>
                  {pa.sampleState === "loading"
                    ? t("pa.samplesLoading", { pct: pa.samplePct })
                    : pa.useSamples && pa.sampleState === "ready"
                      ? t("pa.samplesReady")
                      : pa.useSamples && pa.sampleState === "idle"
                        ? t("pa.samplesIdle")
                        : t("pa.synth")}
                </span>
                <span className="text-[10px] opacity-75">{pa.sampleState === "loading" ? `${pa.samplePct}%` : ""}</span>
              </button>
              <p className="text-[11px] text-muted">{t("pa.samplesHint")}</p>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-2">
              <span className="text-muted">{t("pa.room")}</span>
              <select
                value={pa.room}
                onChange={(e) => pa.changeRoom(e.target.value as RoomId)}
                className="rounded-lg border border-white/15 bg-night px-2 py-1.5 text-xs text-cream"
              >
                <option value="practice">{t("pa.roomPractice")}</option>
                <option value="hall">{t("pa.roomHall")}</option>
                <option value="cathedral">{t("pa.roomCathedral")}</option>
              </select>
            </div>

            <label className="flex items-center gap-2">
              <span className="w-16 text-muted">{t("pa.reverbMix")}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={pa.revMix}
                onChange={(e) => pa.changeRevMix(Number(e.target.value))}
                className="flex-1 accent-[#5fb3a1]"
              />
              <b className="w-9 text-right tabular-nums">{pa.revMix}%</b>
            </label>

            <StylePanel style={pa.style} onChange={pa.changeStyle} />

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <span>{t("pa.click")}</span>
              <input
                type="checkbox"
                checked={pa.mix.click}
                onChange={() => pa.toggleMix("click")}
                className="accent-[#5fb3a1]"
              />
            </label>
            <div className="border-t border-white/10 pt-2.5">
              <MicSettings level={pa.level} onLevel={pa.setLevel} busy={pa.playing} />
            </div>
            </>
            )}

            {/* Điện thoại không đủ chỗ cho thanh tốc độ và nút lặp ở hàng nút phát */}
            <div className="space-y-2.5 border-t border-white/10 pt-2.5 md:hidden">
              <label className="flex items-center gap-2">
                <span className="w-16 text-muted">{t("pa.tempo")}</span>
                <input type="range" min={minTempo} max={maxTempo} value={pa.tempo} onChange={(e) => pa.setTempo(Number(e.target.value))} className="min-w-0 flex-1 accent-[#e2b45b]" />
                <b className="w-9 text-right tabular-nums">{pa.tempo}</b>
              </label>
              <button type="button" onClick={onCycleLoop} className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-left font-medium sm:hidden ${loopMode !== "off" ? "border-gold/50 bg-gold/15 text-gold" : "border-white/10 bg-white/5 text-cream"}`}>
                <Icon name={loopMode === "one" ? "repeatOne" : "repeat"} className="h-4 w-4" /> {loopLabel}
              </button>
            </div>

            <div className="space-y-1.5 border-t border-white/10 pt-2.5">
              <div className="text-muted">{lang === "en" ? "Layout priority" : "Chế độ bố cục"}</div>
              <div className="grid grid-cols-3 gap-1">
                {([
                  ["fingerboard", lang === "en" ? "Fingerboard" : "Cần đàn"],
                  ["balanced", lang === "en" ? "Balanced" : "Cân bằng"],
                  ["score", lang === "en" ? "Score" : "Bản nhạc"],
                ] as const).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => changeLayoutMode(m)}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                      layoutMode === m ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-2.5 sm:hidden">
              <div className="mb-1.5 font-semibold text-gold">{t("pa.tips")}</div>
              <p className="mb-1.5 text-cream/80">{pa.bowTip}</p>
              <p className="text-cream/80">{pa.leftTip}</p>
            </div>
          </div>
        )}
      </div>

      {/* Hàng 2 và 3 cuộn được khi màn hình thấp, để thanh nút phát bên dưới luôn hiện đủ */}
      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto tablet-fit:overflow-y-hidden">
      {/* Row 2: Khuông nhạc (chiều cao gọn cố định để ưu tiên cần đàn lớn bên dưới) */}
      <div
        ref={staffBoxRef}
        style={{
          height:
            staffH !== null
              ? `${staffH}px`
              : layoutMode === "score"
                ? "clamp(180px, 34vh, 250px)"
                : layoutMode === "balanced"
                  ? "clamp(145px, 24vh, 195px)"
                  : "clamp(112px, 17vh, 150px)",
        }}
        className="relative flex shrink-0 flex-col bg-[#171020] tablet-fit:min-h-16 tablet-fit:shrink"
      >
        {pa.micErr && (
          <div className="mx-3 mt-1 rounded-lg bg-red-500/15 px-3 py-1 text-xs text-red-200">{pa.micErr}</div>
        )}
        {pa.finished && (
          <div className="absolute inset-x-3 top-1.5 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CFA55B]/40 bg-[#2A1B37] px-3.5 py-2 text-xs">
            <div className="flex items-center gap-3">
              {pa.result != null ? (
                <>
                  <span className="font-display text-2xl font-bold text-[#CFA55B] tabular-nums">{pa.result}%</span>
                  <span className="text-[#F6EDDF]">
                    {pa.result >= 80 ? t("pa.excellent") : pa.result >= 60 ? t("pa.good") : t("pa.slower")}
                  </span>
                  <button type="button" onClick={() => setReportOpen(true)} className="btn btn-ghost !px-2.5 !py-1 text-[11px]">
                    {t("rr.open")}
                  </button>
                </>
              ) : (
                <span className="text-[#F6EDDF]">{t("pa.done")}</span>
              )}
            </div>
            {nextCountdown !== null && (
              <div className="flex items-center gap-2">
                <span className="text-[#CFA55B] tabular-nums">{t(loopMode === "one" ? "rr.againIn" : "pa.nextIn", { n: nextCountdown })}</span>
                <button type="button" onClick={clearNextTimer} className="btn btn-ghost !px-2.5 !py-1 text-[11px]">
                  {t("pa.stayHere")}
                </button>
              </div>
            )}
          </div>
        )}

        <div ref={staffWrap} className="thin-scroll flex h-full items-center overflow-x-auto overflow-y-hidden px-3 py-1">
          <Staff
            events={pa.events}
            marks={marks}
            firstBar={(pa.practice?.from ?? 0) + 1}
            active={pa.active}
            beatsPerBar={song.beatsPerBar}
            playhead={pa.playhead}
            onSeekBeat={pa.seekToBeat}
            className="h-28 w-auto shrink-0 sm:h-36 md:h-full md:max-h-[180px]"
          />
        </div>
      </div>

      {/* Thanh kéo đổi tỉ lệ giữa khuông nhạc và cần đàn */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={lang === "en" ? "Resize staff and fingerboard" : "Kéo đổi tỉ lệ bản nhạc và cần đàn"}
        tabIndex={0}
        onPointerDown={startSplitDrag}
        onPointerMove={moveSplitDrag}
        onPointerUp={endSplitDrag}
        onPointerCancel={endSplitDrag}
        onDoubleClick={() => {
          setStaffH(null);
          try {
            localStorage.removeItem("violit-staff-h");
          } catch {
            /* ignore */
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            applyStaffH((staffBoxRef.current?.getBoundingClientRect().height ?? 132) - 16);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            applyStaffH((staffBoxRef.current?.getBoundingClientRect().height ?? 132) + 16);
          }
        }}
        className="group flex h-3 shrink-0 cursor-row-resize pointer-coarse:h-6 items-center justify-center border-y border-white/10 bg-[#2A1B37]/60 select-none touch-none hover:bg-[#2A1B37]"
      >
        <span className="h-1 w-12 rounded-full bg-[#CFA55B]/45 group-hover:bg-[#CFA55B]" />
      </div>

      {/* Row 3: CẦN ĐÀN LỚN (phần co giãn chính, luôn hiện cả trên điện thoại!) + Ô nốt hiện tại */}
      {(() => {
        const displayNote = cur ?? pa.notes[0]?.note ?? null;
        const dispFing = displayNote ? fingeringFor(displayNote) : null;
        const dispStr = dispFing ? STRINGS[dispFing.string] : null;
        const nextNoteStr = pa.nextNote ? noteName(pa.nextNote, lang) : null;
        return (
          <div className="flex h-[195px] min-h-[195px] flex-1 shrink-0 flex-col justify-center overflow-hidden bg-[#171020] px-2.5 py-2 sm:px-4 md:h-[220px] md:min-h-[220px] xl:h-[160px] xl:min-h-[160px] tablet-fit:h-[17vh] tablet-fit:min-h-[11vh] tablet-fit:shrink">
            <div className={`grid min-h-0 flex-1 items-center gap-2.5 ${showFb ? "grid-rows-[1fr_auto] tablet-fit:grid-cols-[1fr_auto] tablet-fit:grid-rows-1 xl:grid-cols-[1fr_196px] xl:grid-rows-1" : "grid-cols-1"}`}>
              {showFb && (
                <div className="flex h-full max-h-[42vh] min-h-[100px] w-full md:min-h-[140px] items-center justify-center tablet-fit:min-h-0">
                  <Fingerboard
                    note={displayNote}
                    nextNote={pa.nextNote}
                    showNames
                    showMap={layoutMode !== "score"}
                    size="lg"
                    highlightString
                    className="h-full max-h-full w-full max-w-full"
                  />
                </div>
              )}

              {/* Ô nốt hiện tại: dải ngang gọn trên mobile/tablet/iPad, cột phải trên desktop xl */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#2A1B37] px-3.5 py-2 tablet-fit:max-w-[230px] tablet-fit:flex-col tablet-fit:items-start tablet-fit:gap-1 xl:h-full xl:max-h-[260px] xl:flex-col xl:justify-center xl:py-4 xl:text-center">
                <div className="flex items-center gap-3 xl:flex-col xl:gap-1.5">
                  <span className="font-display text-xl leading-tight font-bold whitespace-nowrap text-[#CFA55B] tabular-nums xl:text-2xl">
                    {displayNote ? noteName(displayNote, lang) : "–"}
                  </span>
                  {dispStr && dispFing && (
                    <div className={`flex items-center gap-1.5 text-xs xl:flex-col xl:gap-1 ${pa.useMic ? "flex-wrap" : ""}`}>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#171020] px-2.5 py-0.5 font-semibold text-[#F6EDDF]">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: dispStr.color }} />
                        {stringLabel(dispFing.string, lang)}
                      </span>
                      <span className="font-display text-sm font-bold whitespace-nowrap text-[#EED9A4] tabular-nums xl:text-base">
                        {dispFing.finger === 0 ? t("m.open") : t("m.finger", { n: dispFing.finger })}
                      </span>
                      <span className="rounded-full bg-[#171020] px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-[#CFA55B]">
                        {lang === "en" ? `Pos ${dispFing.position}` : `Thế ${dispFing.position}`}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1 tablet-fit:items-start xl:items-center">
                  {nextNoteStr && (
                    <span className="text-[11px] whitespace-nowrap text-muted">
                      {lang === "en" ? "Next:" : "Tiếp:"} <b className="text-[#F6EDDF]">{nextNoteStr}</b>
                    </span>
                  )}
                  {pa.useMic && (
                    <>
                      <div className="text-[11px] text-muted">
                        {t("pa.heard")}: <b className="text-[#F6EDDF]">{pa.heard ? noteName(pa.heard, lang) : "…"}</b>
                      </div>
                      <div className="relative h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                        <span className="absolute inset-y-0 left-1/2 w-px bg-[#5FB3A1]" />
                        {pa.heard && (
                          <span
                            className={`absolute top-0 h-full w-2 -translate-x-1/2 rounded-full ${
                              Math.abs(centsClamped) <= 15 ? "bg-[#5FB3A1]" : "bg-[#CFA55B]"
                            }`}
                            style={{ left: `${50 + centsClamped * 0.9}%` }}
                          />
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Gợi ý xoay ngang cho điện thoại dọc */}
            {!hideRotateHint && (
              <div data-app-roomy className="mt-1 flex shrink-0 items-center justify-between px-1 text-[10px] text-muted md:hidden [@media(max-height:799px)]:hidden">
                <span>{lang === "en" ? "Rotate for a larger fingerboard." : "Xoay ngang để xem cần đàn lớn hơn."}</span>
                <button
                  type="button"
                  onClick={() => {
                    setHideRotateHint(true);
                    try {
                      localStorage.setItem("violit-hide-rotate-hint", "1");
                    } catch {
                      /* ignore */
                    }
                  }}
                  className="shrink-0 px-2 whitespace-nowrap text-[#EED9A4] underline"
                >
                  {t("e.close")}
                </button>
              </div>
            )}
          </div>
        );
      })()}

      </div>

      {/* Row 4: Thanh điều khiển (Transport Bar dính đáy) */}
      <div className="shrink-0 border-t border-white/10 bg-[#140e19]/90 px-3 pt-2 pb-3 backdrop-blur-xl sm:px-4">
        {seekBar}

        <div className="mt-1.5 flex items-center justify-between gap-2">
          {/* Trái (Mobile: Nút danh sách; Desktop: Tempo) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenMobileList}
              aria-label={t("e.playlist")}
              className={`inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 text-xs font-medium text-cream ${onLocked ? "md:hidden" : "xl:hidden"}`}
            >
              <Icon name="list" className="h-4 w-4" />
              <span className="hidden xs:inline md:inline">{t("e.playlist")}</span>
            </button>

            <div className="hidden items-center gap-2 md:flex">
              <span className="text-[11px] text-muted">{t("pa.tempo")}</span>
              <input
                type="range"
                min={minTempo}
                max={maxTempo}
                value={pa.tempo}
                onChange={(e) => pa.setTempo(Number(e.target.value))}
                className="w-20 accent-[#e2b45b] lg:w-24"
                aria-label={t("pa.tempo")}
              />
              <span className="w-10 text-xs font-semibold tabular-nums">{pa.tempo}</span>
              <button
                type="button"
                onClick={() => pa.setTempo(song.bpm)}
                disabled={pa.tempo === song.bpm}
                title={t("pa.tempoReset")}
                aria-label={t("pa.tempoReset")}
                className="grid h-7 w-7 place-items-center rounded-full border border-white/10 text-muted transition hover:text-cream disabled:opacity-30"
              >
                <Icon name="reset" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Giữa: ⏮ ⏯ ⏭ 🔁 ■ */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {loopBtn}

            {prevBtn}

            {playBtn}

            {nextBtn}

            <button
              type="button"
              onClick={() => {
                clearNextTimer();
                pa.stop();
              }}
              disabled={!pa.playing && !pa.paused && !pa.finished}
              title={t("pa.stop")}
              aria-label={t("pa.stop")}
              className="hidden h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-cream disabled:opacity-30 sm:grid"
            >
              <Icon name="stop" className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Phải: Micro & Âm lượng tổng */}
          <div className="relative flex items-center gap-1.5">
            {micBtn}

            <button
              type="button"
              onClick={() => setVolOpen((v) => !v)}
              title={t("pa.volume")}
              aria-label={t("pa.volume")}
              className="hidden h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-muted transition hover:text-cream sm:grid"
            >
              <Icon name={pa.volume === 0 ? "volumeMute" : "volume"} className="h-4 w-4" />
            </button>

            {volOpen && (
              <div className="absolute right-0 bottom-12 z-30 flex flex-col items-center gap-2 rounded-2xl border border-white/15 bg-[#17111d]/95 p-3 shadow-2xl backdrop-blur-xl">
                <span className="text-[10px] font-semibold tabular-nums">{pa.volume}%</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={pa.volume}
                  onChange={(e) => pa.changeVolume(Number(e.target.value))}
                  className="h-24 w-4 cursor-pointer accent-[#e2b45b]"
                  style={{ writingMode: "vertical-lr", direction: "rtl" }}
                  aria-label={t("pa.volume")}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (pa.volume > 0) {
                      lastMutedVolRef.current = pa.volume;
                      pa.changeVolume(0);
                    } else {
                      pa.changeVolume(lastMutedVolRef.current || 80);
                    }
                  }}
                  aria-label={t("pa.mute")}
                  className="text-muted hover:text-cream"
                >
                  <Icon name={pa.volume === 0 ? "volumeMute" : "volume"} className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {sheetOpen && createPortal(
        <ScoreSheet
          title={song.title}
          subtitle={`${song.composer} · ${song.beatsPerBar}/4 · ${pa.tempo} BPM`}
          badge={
            pa.micErr ? (
              <span className="max-w-[40%] text-[11px] text-red-200">{pa.micErr}</span>
            ) : pa.countingIn ? (
              <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold">{t("pa.countIn")}</span>
            ) : null
          }
          events={pa.events}
          marks={marks}
          active={pa.active}
          beatsPerBar={song.beatsPerBar}
          firstBar={(pa.practice?.from ?? 0) + 1}
          playhead={pa.playhead}
          onSeekBeat={pa.seekToBeat}
          onClose={() => setSheetOpen(false)}
        >
          <div className="min-w-0 short:flex-1">{seekBar}</div>
          <div className="flex items-center justify-between gap-2">
            <label className="flex w-28 items-center gap-2 sm:w-44">
              <span className="hidden text-[11px] text-muted sm:inline">{t("pa.tempo")}</span>
              <input type="range" min={minTempo} max={maxTempo} value={pa.tempo} onChange={(e) => pa.setTempo(Number(e.target.value))} aria-label={t("pa.tempo")} className="min-w-0 flex-1 accent-[#e2b45b]" />
              <span className="w-7 text-xs font-semibold tabular-nums">{pa.tempo}</span>
            </label>
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              {loopBtn}
              {prevBtn}
              {playBtn}
              {nextBtn}
            </div>
            <div className="flex w-28 justify-end sm:w-44 short:w-auto">{micBtn}</div>
          </div>
        </ScoreSheet>,
        document.body,
      )}

      {/* Thẻ .card có backdrop-filter nên sẽ cắt mất hộp thoại fixed; đưa ra ngoài body */}
      {reportOpen && pa.report && createPortal(
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-3 backdrop-blur-xs" onClick={() => setReportOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={t("rr.title")} className="card max-h-[88dvh] w-full max-w-xl overflow-y-auto p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-gold">{t("rr.title")}</h3>
              <button type="button" onClick={() => setReportOpen(false)} aria-label={t("e.close")} className="grid h-9 w-9 place-items-center text-muted hover:text-cream">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <RunReport
              report={pa.report}
              noteNames={pa.notes.map((n) => n.note ?? "")}
              practice={pa.practice}
              onPractice={(r) => {
                clearNextTimer();
                pa.practiceBars(r);
              }}
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearNextTimer();
                  void pa.start(0);
                }}
                className="btn btn-ghost !px-4 !py-2 text-sm"
              >
                {t("rr.again")}
              </button>
              {nextCountdown !== null && (
                <span className="flex items-center gap-2 text-xs text-gold tabular-nums">
                  {t(loopMode === "one" ? "rr.againIn" : "pa.nextIn", { n: nextCountdown })}
                  <button type="button" onClick={clearNextTimer} className="btn btn-ghost !px-2.5 !py-1 text-[11px]">
                    {t("pa.stayHere")}
                  </button>
                </span>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Modal bảng phím tắt (?) */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#17111d] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-gold">{t("pa.shortcuts")}</h3>
              <button type="button" onClick={() => setShortcutsOpen(false)} aria-label={t("e.close")} className="text-muted hover:text-cream">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs">
              {[
                ["Space", t("pa.scSpace")],
                ["← / →", t("pa.scArrows")],
                ["Shift+← / →", t("pa.scShiftArrows")],
                ["L", t("pa.scLoop")],
                ["M", t("pa.scMic")],
                ["F", t("pa.scSheet")],
                ["/", t("pa.scSearch")],
                ["?", t("pa.scHelp")],
              ].map(([k, d]) => (
                <li key={k} className="flex items-center justify-between gap-3">
                  <span className="text-cream/85">{d}</span>
                  <kbd className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[11px] text-gold">{k}</kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
