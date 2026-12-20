"use client";
import { useEffect, useRef, useState } from "react";
import type { Mix, RoomId } from "@/lib/audio/engine";
import { noteName } from "@/lib/music";
import type { Song } from "@/content/songs";
import { useLang, useT } from "@/lib/i18n-client";
import { beatToStaffX, computeStaffLayout, Fingerboard, NoteBadge, Staff } from "../MusicArt";
import { Icon } from "../art/Icons";
import { EnsembleSeekBar } from "./EnsembleSeekBar";
import { formatTime, INSTR, usePlayAlong } from "./usePlayAlong";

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
  const [showFb, setShowFb] = useState<boolean>(true);
  const lastMutedVolRef = useRef(80);
  const prevSongIdRef = useRef(song.id);

  // Tự ẩn cần đàn trên màn hình thấp (< 800px) hoặc tablet/mobile (< 1024px)
  useEffect(() => {
    const syncFbDefault = () => {
      if (window.innerWidth < 1024 || window.innerHeight < 740) {
        setShowFb(false);
      } else {
        setShowFb(true);
      }
    };
    syncFbDefault();
    window.addEventListener("resize", syncFbDefault);
    return () => window.removeEventListener("resize", syncFbDefault);
  }, []);

  const clearNextTimer = () => {
    if (nextTimerRef.current !== null) {
      window.clearInterval(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    setNextCountdown(null);
  };

  const handleEnded = ({ scored }: { scored: boolean; score: number | null }) => {
    if (loopMode === "one") {
      setTimeout(() => void pa.start(0), 150);
      return;
    }
    const shouldAdvance = loopMode === "all" || !isLastInList;
    if (!shouldAdvance) return;

    if (scored) {
      // Nếu bật micro chấm điểm: hiện điểm 4s rồi mới tự sang bài sau
      let remain = 4;
      setNextCountdown(remain);
      clearNextTimer();
      setNextCountdown(remain);
      nextTimerRef.current = window.setInterval(() => {
        remain--;
        if (remain <= 0) {
          clearNextTimer();
          onNext();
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
  });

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
  useEffect(() => {
    const el = staffWrap.current;
    if (!el || (!pa.playing && !pa.paused)) return;
    const layout = computeStaffLayout(pa.events, song.beatsPerBar);
    const svgX = beatToStaffX(layout, pa.currentBeat);
    const svgEl = el.querySelector("svg");
    const renderedW = svgEl ? svgEl.getBoundingClientRect().width : layout.width;
    const px = (svgX / Math.max(1, layout.width)) * renderedW;
    const targetLeft = Math.max(0, px - el.clientWidth / 3);
    el.scrollLeft = targetLeft;
  }, [pa.currentBeat, pa.events, pa.paused, pa.playing, song.beatsPerBar]);

  const handlePrevBtn = () => {
    clearNextTimer();
    if (pa.elapsed > 3) {
      pa.seek(0);
    } else {
      onPrev();
    }
  };

  const handleNextBtn = () => {
    clearNextTimer();
    onNext();
  };

  // Phím tắt toàn trang (bỏ qua khi đang nhập liệu)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
        pa.seekToBeat(Math.max(0, pa.currentBeat - song.beatsPerBar));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        pa.seekToBeat(Math.min(pa.totalBeats, pa.currentBeat + song.beatsPerBar));
      } else if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        onCycleLoop();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        pa.setUseMic(!pa.useMic);
      } else if (e.key === "/") {
        e.preventDefault();
        onFocusSearch();
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === "Escape") {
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
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title,
        artist: song.composer,
        album: "Violit",
        artwork: [{ src: "/icons/192", sizes: "192x192", type: "image/png" }],
      });
      navigator.mediaSession.playbackState = pa.playing ? "playing" : pa.paused ? "paused" : "none";
      navigator.mediaSession.setActionHandler("play", () => pa.togglePlay());
      navigator.mediaSession.setActionHandler("pause", () => pa.pause());
      navigator.mediaSession.setActionHandler("stop", () => pa.stop());
      navigator.mediaSession.setActionHandler("previoustrack", () => handlePrevBtn());
      navigator.mediaSession.setActionHandler("nexttrack", () => handleNextBtn());
      navigator.mediaSession.setActionHandler("seekto", (d) => {
        if (typeof d.seekTime === "number") pa.seek(d.seekTime);
      });
    } catch {
      /* trình duyệt không hỗ trợ đầy đủ */
    }
  });

  const cur = pa.curNote;
  const minTempo = Math.round(song.bpm * 0.5);
  const maxTempo = Math.round(song.bpm * 1.25);
  const loopLabel = loopMode === "one" ? t("pa.loopOne") : loopMode === "all" ? t("pa.loopAll") : t("pa.loopOff");
  const centsClamped = Math.max(-50, Math.min(50, pa.heardCents));

  return (
    <div className="card relative flex h-full min-h-0 flex-col overflow-hidden">
      {/* Row 1: Thông tin bài gọn 1 dòng + icon bật tắt nhạc cụ + nút Tuỳ chỉnh */}
      <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-white/[0.025] px-3 py-2 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display truncate text-base font-bold text-cream sm:text-lg">{song.title}</h2>
              {pa.countingIn && (
                <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold">
                  {t("pa.countIn")}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-muted tabular-nums">
              {song.composer} · {t(`tier.${song.difficulty}`)} · {song.beatsPerBar}/4 · {pa.tempo} BPM
            </p>
          </div>
        </div>

        {/* Icon bật/tắt nhạc cụ (1 hàng) + Tips + Cần đàn + Settings */}
        <div className="flex shrink-0 items-center gap-1">
          {INSTR.map((i) => {
            const on = pa.mix[i.key];
            return (
              <button
                key={i.key}
                type="button"
                onClick={() => pa.toggleMix(i.key)}
                title={`${t(i.tKey)}: ${on ? t("pa.on") : t("pa.off")}`}
                aria-label={`${t(i.tKey)}: ${on ? t("pa.on") : t("pa.off")}`}
                aria-pressed={on}
                className="grid h-8 w-8 place-items-center rounded-lg border text-[10px] font-bold transition"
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
              setTipsOpen((v) => !v);
              setSettingsOpen(false);
            }}
            title={t("pa.tips")}
            aria-label={t("pa.tips")}
            aria-expanded={tipsOpen}
            className={`hidden h-8 w-8 place-items-center rounded-lg border transition sm:grid ${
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
            className={`hidden h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition sm:inline-flex ${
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
            className={`grid h-8 w-8 place-items-center rounded-lg border transition ${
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
          <div className="absolute top-full right-3 z-30 mt-1.5 w-[min(320px,calc(100%-1.5rem))] space-y-3 rounded-2xl border border-white/15 bg-[#17111d]/95 p-4 text-xs shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between font-semibold text-cream">
              <span>{t("pa.settings")}</span>
              <button type="button" onClick={() => setSettingsOpen(false)} aria-label={t("e.close")} className="text-muted hover:text-cream">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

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

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <span>{t("pa.click")}</span>
              <input
                type="checkbox"
                checked={pa.mix.click}
                onChange={() => pa.toggleMix("click")}
                className="accent-[#5fb3a1]"
              />
            </label>

            <div className="border-t border-white/10 pt-2.5 sm:hidden">
              <div className="mb-1.5 font-semibold text-gold">{t("pa.tips")}</div>
              <p className="mb-1.5 text-cream/80">{pa.bowTip}</p>
              <p className="text-cream/80">{pa.leftTip}</p>
            </div>
          </div>
        )}
      </div>

      {/* Row 2: Khuông nhạc (co giãn lớn nhất, click để tua, tự cuộn mượt) */}
      <div className="relative flex min-h-0 flex-1 flex-col bg-black/20">
        {pa.micErr && (
          <div className="mx-3 mt-2 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs text-red-200">{pa.micErr}</div>
        )}
        {pa.finished && (
          <div className="absolute inset-x-3 top-2 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/30 bg-[#1a1322]/95 px-3.5 py-2 text-xs shadow-xl backdrop-blur">
            <div className="flex items-center gap-3">
              {pa.result != null ? (
                <>
                  <span className="font-display text-2xl font-bold text-gold tabular-nums">{pa.result}%</span>
                  <span className="text-cream/85">
                    {pa.result >= 80 ? t("pa.excellent") : pa.result >= 60 ? t("pa.good") : t("pa.slower")}
                  </span>
                </>
              ) : (
                <span className="text-cream/85">{t("pa.done")}</span>
              )}
            </div>
            {nextCountdown !== null && (
              <div className="flex items-center gap-2">
                <span className="text-gold tabular-nums">{t("pa.nextIn", { n: nextCountdown })}</span>
                <button type="button" onClick={clearNextTimer} className="btn btn-ghost !px-2.5 !py-1 text-[11px]">
                  {t("pa.stayHere")}
                </button>
              </div>
            )}
          </div>
        )}

        <div ref={staffWrap} className="thin-scroll flex flex-1 items-center overflow-x-auto overflow-y-hidden px-3 py-2">
          <Staff
            events={pa.events}
            active={pa.active}
            beatsPerBar={song.beatsPerBar}
            playheadBeat={pa.currentBeat}
            onSeekBeat={pa.seekToBeat}
            className="h-full max-h-[260px] min-h-[120px] w-auto shrink-0"
          />
        </div>
      </div>

      {/* Row 3: Cần đàn + Nốt hiện tại */}
      <div className="shrink-0 border-t border-white/8 bg-white/[0.015] px-3 py-2 sm:px-4">
        <div className={`grid items-center gap-3 ${showFb ? "md:grid-cols-[1fr_200px]" : "grid-cols-1"}`}>
          {showFb && (
            <div className="hidden h-[126px] items-center justify-center sm:flex">
              <Fingerboard note={cur ?? pa.notes[0]?.note} className="max-h-full w-auto max-w-full" />
            </div>
          )}

          <div
            className={`flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-black/25 px-3 py-1.5 ${
              showFb ? "md:flex-col md:justify-center md:py-2 md:text-center" : ""
            }`}
          >
            <div className="flex items-center gap-3 md:flex-col md:gap-1">
              <span className="font-display text-3xl leading-none font-bold text-gold tabular-nums md:text-4xl">
                {cur ? noteName(cur, lang) : "–"}
              </span>
              {cur ? (
                <NoteBadge note={cur} />
              ) : (
                <span className="text-xs text-muted">{t("pa.current")}</span>
              )}
            </div>

            {pa.useMic ? (
              <div className="flex flex-col items-end gap-1 md:items-center">
                <div className="text-[11px] text-muted">
                  {t("pa.heard")}: <b className="text-cream">{pa.heard ? noteName(pa.heard, lang) : "…"}</b>
                </div>
                <div className="relative h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                  <span className="absolute inset-y-0 left-1/2 w-px bg-teal/70" />
                  {pa.heard && (
                    <span
                      className={`absolute top-0 h-full w-2 -translate-x-1/2 rounded-full transition-all duration-75 ${
                        Math.abs(centsClamped) <= 15 ? "bg-teal" : "bg-amber"
                      }`}
                      style={{ left: `${50 + centsClamped * 0.9}%` }}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div className="text-right text-[11px] text-muted tabular-nums md:hidden">
                {t("pa.barTime", { bar: pa.currentBar, time: formatTime(pa.elapsed) })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 4: Thanh điều khiển (Transport Bar dính đáy) */}
      <div className="shrink-0 border-t border-white/10 bg-[#140e19]/90 px-3 pt-2 pb-2.5 backdrop-blur-xl sm:px-4">
        <EnsembleSeekBar
          elapsed={pa.elapsed}
          duration={pa.duration}
          totalBars={song.measures.length}
          beatsPerBar={song.beatsPerBar}
          loading={pa.sampleState === "loading"}
          onSeek={pa.seek}
        />

        <div className="mt-1.5 flex items-center justify-between gap-2">
          {/* Trái (Mobile: Nút danh sách; Desktop: Tempo) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenMobileList}
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 text-xs font-medium text-cream md:hidden"
            >
              <Icon name="list" className="h-4 w-4" />
              <span className="hidden xs:inline">{t("e.playlist")}</span>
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

            <button
              type="button"
              onClick={handlePrevBtn}
              title={t("pa.prev")}
              aria-label={t("pa.prev")}
              className="grid h-11 w-11 place-items-center rounded-full text-cream/90 transition hover:bg-white/10 sm:h-10 sm:w-10"
            >
              <Icon name="prev" className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                clearNextTimer();
                pa.togglePlay();
              }}
              aria-label={pa.playing ? t("pa.pause") : pa.paused ? t("pa.resume") : t("pa.play")}
              title={pa.playing ? t("pa.pause") : pa.paused ? t("pa.resume") : t("pa.play")}
              className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-[#f5d48a] to-[#c98a2e] text-[#1b1206] shadow-lg shadow-gold/30 transition active:scale-95 sm:h-14 sm:w-14"
            >
              <Icon name={pa.playing ? "pause" : "play"} className="h-6 w-6" />
            </button>

            <button
              type="button"
              onClick={handleNextBtn}
              title={t("pa.next")}
              aria-label={t("pa.next")}
              className="grid h-11 w-11 place-items-center rounded-full text-cream/90 transition hover:bg-white/10 sm:h-10 sm:w-10"
            >
              <Icon name="next" className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                clearNextTimer();
                pa.stop();
              }}
              disabled={!pa.playing && !pa.paused && pa.elapsed === 0}
              title={t("pa.stop")}
              aria-label={t("pa.stop")}
              className="hidden h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-cream disabled:opacity-30 sm:grid"
            >
              <Icon name="stop" className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Phải: Micro & Âm lượng tổng */}
          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => pa.setUseMic(!pa.useMic)}
              title={`${t("pa.micShort")} (${t("pa.micPauseHint")})`}
              aria-label={t("pa.micShort")}
              aria-pressed={pa.useMic}
              className={`grid h-11 w-11 place-items-center rounded-full border transition sm:h-9 sm:w-9 ${
                pa.useMic
                  ? "border-rose/60 bg-rose/20 text-rose"
                  : "border-white/10 bg-white/[0.03] text-muted hover:text-cream"
              }`}
            >
              <Icon name="mic" className="h-4 w-4" />
            </button>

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
