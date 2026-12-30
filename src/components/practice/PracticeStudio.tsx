"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import { IntonationDrone } from "@/components/audio/IntonationDrone";
import { formatMmSs, usePracticeTimer } from "./PracticeTimerContext";
import { PracticeMetronome } from "./PracticeMetronome";
import { PracticeRecorderTab } from "./PracticeRecorderTab";
import { PracticeRecordingsPanel } from "./PracticeRecordingsPanel";

const LazyMiniTuner = dynamic(() => import("./PracticeMiniTuner").then((m) => m.PracticeMiniTuner), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-xs text-muted">Loading tuner...</div>,
});

type TabId = "metronome" | "drone" | "record" | "tuner";

const NOTE_CHIPS_VI = ["Gam", "Bài học", "Bài nhạc", "Kỹ thuật vĩ"];
const NOTE_CHIPS_EN = ["Scales", "Lesson", "Piece", "Bowing"];

export function PracticeStudio({
  initialTodayMin,
  dailyGoalMin,
  streak,
}: {
  initialTodayMin: number;
  dailyGoalMin: number;
  streak: number;
}) {
  const t = useT();
  const en = useLang() === "en";
  const router = useRouter();
  const timer = usePracticeTimer();
  // `timer` đổi mỗi lần đồng hồ nhích; hai hàm này thì cố định, nên callback bên dưới không đổi theo
  const { notifyToolActive, confirmStillPracticing } = timer;

  const [tab, setTab] = useState<TabId>("metronome");
  const [metroOn, setMetroOn] = useState(false);
  const [droneOn, setDroneOn] = useState(false);
  const [recOn, setRecOn] = useState(false);
  const [tunerOn, setTunerOn] = useState(false);
  const [tunerOpened, setTunerOpened] = useState(false);
  const [presetBpm, setPresetBpm] = useState<number | null>(null);
  const [presetRootMidi, setPresetRootMidi] = useState<number | null>(null);

  const [todayMin, setTodayMin] = useState(initialTodayMin);
  const [curStreak, setCurStreak] = useState(streak);
  const [refreshKey, setRefreshKey] = useState(0);
  const [recCount, setRecCount] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const runningMin = Math.floor(timer.secs / 60);
  const totalTodayMin = todayMin + runningMin;
  const goalPct = Math.min(100, Math.round((totalTodayMin / Math.max(1, dailyGoalMin)) * 100));
  const goalReached = totalTodayMin >= dailyGoalMin;

  const ringR = 16;
  const ringCirc = 2 * Math.PI * ringR;
  const ringDash = ringCirc - (goalPct / 100) * ringCirc;

  const saveSession = async () => {
    const minutes = Math.max(1, Math.round(timer.secs / 60));
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await api<{ streak?: number; minutes: number; xp: number }>("/api/practice", "POST", {
        minutes,
        kind: timer.primaryKind,
        note: timer.note || undefined,
      });
      setTodayMin((m) => m + res.minutes);
      if (typeof res.streak === "number") setCurStreak(res.streak);
      setSaveMsg(res.minutes > 0 ? t("p.saved", { n: res.minutes, xp: res.xp }) : t("p.alreadyLogged"));
      timer.reset();
      router.refresh();
    } catch {
      setSaveMsg(t("c.errSave"));
    } finally {
      setSaving(false);
    }
  };

  const handleMetroActive = useCallback(
    (on: boolean) => {
      setMetroOn(on);
      if (on) notifyToolActive("metronome");
    },
    [notifyToolActive],
  );
  const handleDroneActive = useCallback(
    (on: boolean) => {
      setDroneOn(on);
      if (on) notifyToolActive("drone");
    },
    [notifyToolActive],
  );
  const handleRecActive = useCallback(
    (on: boolean) => {
      setRecOn(on);
      if (on) notifyToolActive("recording");
    },
    [notifyToolActive],
  );
  const handleTunerActive = useCallback(
    (on: boolean) => {
      setTunerOn(on);
      if (on) notifyToolActive("tuner");
    },
    [notifyToolActive],
  );

  // Đang ghi âm là đang tập: không để đồng hồ coi là ngồi không rồi tự dừng
  useEffect(() => {
    if (!recOn) return;
    const id = window.setInterval(confirmStillPracticing, 30_000);
    return () => clearInterval(id);
  }, [recOn, confirmStillPracticing]);

  const tabs: { id: TabId; label: string; icon: string; active: boolean }[] = [
    { id: "metronome", label: en ? "Metronome" : "Đếm nhịp", icon: "metronome", active: metroOn },
    { id: "drone", label: en ? "Drone" : "Âm nền", icon: "wave", active: droneOn },
    { id: "record", label: en ? "Record" : "Ghi âm", icon: "mic", active: recOn },
    { id: "tuner", label: en ? "Tuner" : "Lên dây", icon: "tuner", active: tunerOn },
  ];

  const chips = en ? NOTE_CHIPS_EN : NOTE_CHIPS_VI;

  return (
    <div className="touch-area space-y-4 pb-20 md:pb-6">
      {/* Desktop & Tablet sticky session bar */}
      <header className="hidden card px-5 py-3 md:block">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="sr-only">{en ? "Practice Studio" : "Phòng tập"}</h1>
            <div className="flex items-center gap-2 font-mono text-3xl font-bold text-[#CFA55B] tabular-nums">
              <Icon name="clock" className="h-6 w-6" />
              <span>{formatMmSs(timer.secs)}</span>
            </div>
            <button
              type="button"
              onClick={() => (timer.running ? timer.pause() : timer.start())}
              className={`min-h-10 rounded-xl px-4 text-xs font-semibold ${
                timer.running ? "border border-white/20 bg-[#171020] text-[#F6EDDF]" : "bg-[#CFA55B] text-[#171020]"
              }`}
            >
              {timer.running ? t("p.pause") : timer.secs > 0 ? t("p.resume") : t("p.start")}
            </button>
            <button
              type="button"
              disabled={saving || timer.secs < 60}
              onClick={() => void saveSession()}
              className="min-h-10 rounded-xl bg-[#5FB3A1] px-4 text-xs font-semibold text-[#171020] disabled:opacity-40"
            >
              {t("p.saveSession")}
            </button>
            {timer.secs > 0 && (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="min-h-10 rounded-full border border-white/15 px-3 text-xs text-muted hover:text-red-300"
              >
                {en ? "Reset" : "Huỷ"}
              </button>
            )}
          </div>

          {/* Goal ring & streak */}
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 40 40" className="h-10 w-10 -rotate-90" aria-hidden="true">
                <circle cx="20" cy="20" r={ringR} fill="none" stroke="#171020" strokeWidth="4" />
                <circle
                  cx="20"
                  cy="20"
                  r={ringR}
                  fill="none"
                  stroke={goalReached ? "#5FB3A1" : "#CFA55B"}
                  strokeWidth="4"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringDash}
                  strokeLinecap="round"
                />
              </svg>
              <div className="leading-tight tabular-nums">
                <div className="font-bold text-[#F6EDDF]">
                  {totalTodayMin}/{dailyGoalMin} {en ? "min" : "phút"}
                </div>
                <div className="text-[10px] text-muted">{en ? "Today's goal" : "Mục tiêu hôm nay"}</div>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 rounded-full bg-[#171020] px-3 py-1.5 font-semibold text-[#EED9A4] tabular-nums">
              <Icon name="flame" className="h-3.5 w-3.5 text-[#CFA55B]" />
              {curStreak} {en ? "d" : "ngày"}
            </div>
          </div>
        </div>

        {/* Note row + chips + auto-start */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2.5">
          <input
            value={timer.note}
            onChange={(e) => timer.setNote(e.target.value)}
            placeholder={t("p.notePh")}
            className="input !py-1 max-w-xs bg-[#171020] text-xs"
          />
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => timer.setNote(timer.note ? `${timer.note}, ${c}` : c)}
              className="rounded-full bg-[#171020] px-2.5 py-1 text-[11px] text-[#EED9A4] hover:bg-white/10"
            >
              + {c}
            </button>
          ))}
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-[11px] text-muted">
            <input
              type="checkbox"
              checked={timer.autoStart}
              onChange={(e) => timer.setAutoStart(e.target.checked)}
              className="accent-[#CFA55B]"
            />
            <span>{en ? "Auto-start" : "Tự bắt đầu"}</span>
          </label>
          <label
            className="flex cursor-pointer items-center gap-2 text-xs text-muted"
            title={en ? "Sound stays on this device and is not recorded." : "Âm thanh chỉ xử lý trên máy này, không ghi lại."}
          >
            <input type="checkbox" checked={timer.listen} onChange={(e) => timer.setListen(e.target.checked)} className="accent-[#CFA55B]" />
            <span>
              {timer.listenError
                ? en ? "Microphone unavailable" : "Không mở được micro"
                : en ? "Listen for my violin so the timer keeps running" : "Nghe tiếng đàn để không tự dừng"}
            </span>
          </label>
        </div>
        {saveMsg && (
          <p aria-live="polite" className="mt-2 text-xs font-semibold text-[#5FB3A1]">
            {saveMsg}
          </p>
        )}
      </header>

      {/* Idle warning banner */}
      {timer.idleWarning && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#CFA55B] bg-[#2A1B37] px-4 py-2.5 text-xs text-[#EED9A4]">
          <span>{en ? "Are you still practicing? Timer will auto-pause in 1 minute." : "Bạn còn đang tập không? Đồng hồ sẽ tự tạm dừng sau 1 phút."}</span>
          <button
            type="button"
            onClick={() => timer.confirmStillPracticing()}
            className="rounded-full bg-[#CFA55B] px-3 py-1 font-bold text-[#171020]"
          >
            {en ? "Still practicing" : "Vẫn đang tập"}
          </button>
        </div>
      )}

      {/* Main workspace grid */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:h-[calc(100dvh-235px)] lg:min-h-[430px] lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: Tabbed tools */}
        <section className="flex min-h-[420px] flex-col card p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div role="tablist" aria-label={en ? "Practice tools" : "Công cụ luyện tập"} className="grid flex-1 grid-cols-4 gap-1 rounded-xl bg-[#171020] p-1 sm:flex sm:flex-none">
              {tabs.map((tb) => {
                const selected = tab === tb.id;
                return (
                  <button
                    key={tb.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setTab(tb.id);
                      if (tb.id === "tuner") setTunerOpened(true);
                    }}
                    className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-semibold transition sm:min-h-10 sm:flex-row sm:gap-2 sm:px-4 sm:text-xs ${
                      selected ? "bg-[#CFA55B] font-bold text-[#171020]" : "text-[#F6EDDF]/80 hover:bg-white/5"
                    }`}
                  >
                    <Icon name={tb.icon} className="h-4 w-4" />
                    <span>{tb.label}</span>
                    {tb.active && <span className={`h-2 w-2 rounded-full ${selected ? "bg-[#171020]" : "bg-[#5FB3A1]"}`} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Keep audio tools mounted so metronome + drone play simultaneously across tabs! */}
          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto pr-0.5">
            <div className={tab === "metronome" ? "block" : "hidden"}>
              <PracticeMetronome presetBpm={presetBpm} onActiveChange={handleMetroActive} isFocused={tab === "metronome"} />
            </div>
            <div className={tab === "drone" ? "block space-y-3" : "hidden"}>
              <IntonationDrone compact presetRootMidi={presetRootMidi} onActiveChange={handleDroneActive} />
              <div className="text-right text-xs">
                <Link href="/intonation" className="font-semibold text-[#CFA55B] hover:underline">
                  {t("dr.openFull")} →
                </Link>
              </div>
            </div>
            <div className={tab === "record" ? "block" : "hidden"}>
              <PracticeRecorderTab
                onActiveChange={handleRecActive}
                onSaved={() => setRefreshKey((k) => k + 1)}
              />
            </div>
            <div className={tab === "tuner" ? "block" : "hidden"}>
              {tunerOpened && <LazyMiniTuner onActiveChange={handleTunerActive} />}
            </div>
          </div>
        </section>

        {/* Right: Recordings panel (desktop + tablet) */}
        <aside className="hidden min-h-0 md:block md:max-h-[360px] lg:max-h-none">
          <PracticeRecordingsPanel
            refreshKey={refreshKey}
            onCountChange={setRecCount}
            onGoRecord={() => setTab("record")}
          />
        </aside>
      </div>

      {/* Bottom quick strip: Today's Practice + Technique Lab card */}
      <div className="grid gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))_1.15fr]">
        <button type="button" onClick={() => setSheetOpen(true)} className="card flex w-full items-center justify-between gap-3 px-4 py-3 text-left md:hidden">
          <span className="flex min-w-0 items-center gap-3 text-sm font-semibold">
            <Icon name="list" className="h-5 w-5 shrink-0 text-gold" /> {en ? "My recordings" : "Bản ghi của tôi"}
          </span>
          <span className="chip shrink-0 tabular-nums">{recCount}</span>
        </button>
        {[
          {
            title: en ? "D Major Scale · 72 BPM" : "Gam Rê trưởng · 72 BPM",
            sub: en ? "Metronome + D Drone" : "Máy đếm nhịp + Âm nền Rê",
            onClick: () => {
              setPresetBpm(72);
              setPresetRootMidi(50);
              setTab("metronome");
            },
          },
          {
            title: en ? "Intonation Check · A" : "Luyện cao độ · Dây La",
            sub: en ? "Just intonation drone" : "Âm nền thuần trên A3",
            onClick: () => {
              setPresetRootMidi(57);
              setTab("drone");
            },
          },
          {
            title: en ? "Record a Take" : "Thu âm kiểm tra",
            sub: en ? "Compare pitch & rhythm" : "Nghe lại & tự đánh giá",
            onClick: () => setTab("record"),
          },
        ].map((card) => (
          <div key={card.title} className="flex items-center justify-between gap-2 card px-4 py-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#F6EDDF]">{card.title}</div>
              <div className="truncate text-xs text-muted">{card.sub}</div>
            </div>
            <button type="button" onClick={card.onClick} className="min-h-9 shrink-0 rounded-lg border border-[#CFA55B]/40 px-3 text-xs font-semibold text-[#CFA55B] hover:bg-[#CFA55B] hover:text-[#171020]">
              {en ? "Start" : "Bắt đầu"}
            </button>
          </div>
        ))}

        <Link
          href="/practice/techniques"
          className="flex items-center justify-between gap-3 card px-4 py-3 transition hover:border-[#CFA55B]"
        >
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-[#F6EDDF]">
              {en ? "Technique Lab" : "Phòng kỹ thuật"}
            </div>
            <div className="truncate text-xs text-muted">
              Vibrato, tremolo, trill, {en ? "harmonics" : "bồi âm"}
            </div>
          </div>
          <Icon name="bow" className="h-5 w-5 shrink-0 text-[#CFA55B]" />
        </Link>
      </div>

      {/* Mobile bottom sticky session bar (sits above mobile bottom nav) */}
      <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-2 border-t border-white/10 bg-[#2A1B37] px-3 py-2 md:hidden">
        <div className="flex items-center gap-2 font-mono text-lg font-bold text-[#CFA55B] tabular-nums">
          <Icon name="clock" className="h-4 w-4" />
          <span>{formatMmSs(timer.secs)}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (timer.running ? timer.pause() : timer.start())}
            aria-label={timer.running ? "Pause" : "Start"}
            className="grid h-10 w-10 place-items-center rounded-full bg-[#CFA55B] text-[#171020]"
          >
            <Icon name={timer.running ? "pause" : "play"} className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={saving || timer.secs < 60}
            onClick={() => void saveSession()}
            aria-label="Save session"
            className="grid h-10 w-10 place-items-center rounded-full bg-[#5FB3A1] text-xs font-bold text-[#171020] disabled:opacity-40"
          >
            <Icon name="check" className="h-4 w-4" />
          </button>
          <div className="text-[11px] font-bold text-[#F6EDDF] tabular-nums">
            {totalTodayMin}/{dailyGoalMin}m
          </div>
        </div>
      </div>

      {/* Mobile Recordings bottom sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 md:hidden" onClick={() => setSheetOpen(false)}>
          <div className="fixed inset-x-0 bottom-0 h-[78dvh] rounded-t-3xl pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-[#171020] p-3" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-xs font-bold text-[#EED9A4]">{en ? "My Recordings" : "Bản ghi của tôi"}</span>
              <button type="button" onClick={() => setSheetOpen(false)} className="rounded-full bg-[#2A1B37] px-3 py-1 text-xs">
                {en ? "Close" : "Đóng"}
              </button>
            </div>
            <div className="h-[calc(100%-36px)]">
              <PracticeRecordingsPanel
                refreshKey={refreshKey}
                onCountChange={setRecCount}
                onGoRecord={() => {
                  setSheetOpen(false);
                  setTab("record");
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Branded Cancel Session Confirm Modal */}
      {confirmCancel && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-3xl border border-white/15 bg-[#2A1B37] p-5">
            <h3 className="font-display text-lg font-bold text-[#F6EDDF]">
              {en ? "Discard current session?" : "Huỷ buổi tập hiện tại?"}
            </h3>
            <p className="text-xs text-muted">
              {en ? `Elapsed time (${formatMmSs(timer.secs)}) will not be saved.` : `Thời gian đã tập (${formatMmSs(timer.secs)}) sẽ không được lưu.`}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmCancel(false)} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs">
                {en ? "Keep practicing" : "Tiếp tục tập"}
              </button>
              <button
                type="button"
                onClick={() => {
                  timer.reset();
                  setConfirmCancel(false);
                }}
                className="rounded-xl bg-red-500 px-4 py-2.5 text-xs font-semibold text-white"
              >
                {en ? "Discard" : "Huỷ buổi tập"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
