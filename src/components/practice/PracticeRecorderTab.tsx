"use client";
import { useState } from "react";
import { ALL_LESSONS } from "@/content/curriculum";
import { SONGS } from "@/content/songs";
import { useLang } from "@/lib/i18n-client";
import { Recorder } from "@/components/audio/Recorder";

export function PracticeRecorderTab({
  onSaved,
  onActiveChange,
}: {
  onSaved: (id: string) => void;
  onActiveChange?: (rec: boolean) => void;
}) {
  const en = useLang() === "en";
  const [mode, setMode] = useState<"free" | "lesson" | "song">("free");
  const [lessonId, setLessonId] = useState<string>(ALL_LESSONS[0]?.id ?? "");
  const [songId, setSongId] = useState<string>(SONGS[0]?.id ?? "");
  const [countIn, setCountIn] = useState(true);
  const [withBacking, setWithBacking] = useState(false);

  const selectedLesson = mode === "lesson" ? ALL_LESSONS.find((l) => l.id === lessonId) : undefined;
  const selectedSong = mode === "song" ? SONGS.find((s) => s.id === songId) : undefined;
  const defaultTitle =
    selectedSong?.title ??
    selectedLesson?.title ??
    (en ? "Free practice recording" : "Bản ghi tập tự do");

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl bg-[#171020] p-4">
        <div className="text-xs font-semibold text-[#EED9A4]">
          {en ? "Recording target" : "Mục tiêu ghi âm"}
        </div>
        <div className="flex flex-wrap gap-2">
          {([
            ["free", en ? "Free play" : "Tự do"],
            ["lesson", en ? "Lesson" : "Bài học"],
            ["song", en ? "Piece" : "Bài nhạc"],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setMode(k);
                if (k !== "song") setWithBacking(false);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                mode === k ? "bg-[#CFA55B] text-[#171020]" : "bg-[#2A1B37] text-muted"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {mode === "lesson" && (
          <select value={lessonId} onChange={(e) => setLessonId(e.target.value)} className="input bg-[#2A1B37] text-sm">
            {ALL_LESSONS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        )}

        {mode === "song" && (
          <select value={songId} onChange={(e) => setSongId(e.target.value)} className="input bg-[#2A1B37] text-sm">
            {SONGS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} — {s.composer}
              </option>
            ))}
          </select>
        )}

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={countIn} onChange={(e) => setCountIn(e.target.checked)} className="accent-[#CFA55B]" />
            <span>{en ? "Count in 1 bar" : "Đếm vào 1 ô nhịp"}</span>
          </label>
          {mode === "song" && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={withBacking} onChange={(e) => setWithBacking(e.target.checked)} className="accent-[#5FB3A1]" />
              <span>{en ? "Play ensemble backing" : "Ghi kèm nhạc đệm"}</span>
            </label>
          )}
        </div>
        {(withBacking || mode === "song") && (
          <p className="text-[11px] text-[#EED9A4]/85">
            {en
              ? "Tip: wear headphones so backing audio or metronome clicks do not bleed into your microphone."
              : "Gợi ý: đeo tai nghe để tiếng nhạc đệm hoặc máy đếm nhịp không lọt vào micro."}
          </p>
        )}
      </div>

      <Recorder
        lessonId={mode === "lesson" ? lessonId : undefined}
        songId={mode === "song" ? songId : undefined}
        defaultTitle={defaultTitle}
        countInBars={countIn ? 1 : 0}
        withBacking={mode === "song" ? withBacking : false}
        onSaved={onSaved}
        onActiveChange={onActiveChange}
      />
    </div>
  );
}
