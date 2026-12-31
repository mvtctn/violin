"use client";
import Link from "next/link";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { useLang, useT } from "@/lib/i18n-client";
import { ALL_LESSONS } from "@/content/curriculum";
import { SONGS } from "@/content/songs";
import { Icon } from "@/components/art/Icons";
import { SaveLink } from "@/components/SaveLink";

export type RecItem = {
  id: string;
  lesson_id: string | null;
  song_id: string | null;
  title: string;
  mime: string;
  duration_ms: number;
  size_bytes: number;
  created_at: string;
  recital_id: string | null;
  share_code: string | null;
  recital_active: boolean | null;
  pitch_score: number | null;
  rhythm_score: number | null;
  tone_score: number | null;
};

type FilterKind = "all" | "lesson" | "song" | "free" | "shared";

function relDate(iso: string, en: boolean): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  if (diffMin < 1) return en ? "Just now" : "Vừa xong";
  if (diffMin < 60) return en ? `${diffMin}m ago` : `${diffMin} phút trước`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return en ? `${h}h ago` : `${h} giờ trước`;
  const d = Math.floor(h / 24);
  return en ? `${d}d ago` : `${d} ngày trước`;
}

function fmtDur(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function PracticeRecordingsPanel({
  refreshKey,
  onCountChange,
  onGoRecord,
}: {
  refreshKey: number;
  onCountChange?: (n: number) => void;
  onGoRecord: () => void;
}) {
  const t = useT();
  const en = useLang() === "en";
  const [items, setItems] = useState<RecItem[] | null>(null);
  const [usedBytes, setUsedBytes] = useState(0);
  const [quotaBytes, setQuotaBytes] = useState(20 * 1024 * 1024);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [menuId, setMenuId] = useState<string | null>(null);

  // Custom audio player (only 1 playing at a time)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [curTime, setCurTime] = useState(0);
  const [dur, setDur] = useState(0);

  // Modals (NO window.confirm!)
  const [renameItem, setRenameItem] = useState<RecItem | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [deleteItem, setDeleteItem] = useState<RecItem | null>(null);
  const [recitalItem, setRecitalItem] = useState<RecItem | null>(null);
  const [recitalTitle, setRecitalTitle] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/recordings", { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as { items?: RecItem[]; usedBytes?: number; quotaBytes?: number };
      const list = d.items ?? [];
      setItems(list);
      setUsedBytes(d.usedBytes ?? 0);
      setQuotaBytes(d.quotaBytes ?? 20 * 1024 * 1024);
      onCountChange?.(list.length);
    } catch {
      setItems([]);
    }
  }, [onCountChange]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const showToast = (s: string) => {
    setToast(s);
    window.setTimeout(() => setToast(null), 2600);
  };

  const togglePlay = (r: RecItem) => {
    const el = audioRef.current;
    if (!el) return;
    if (playingId === r.id) {
      if (el.paused) void el.play();
      else el.pause();
      return;
    }
    el.src = `/api/recordings/${r.id}`;
    el.currentTime = 0;
    setPlayingId(r.id);
    setCurTime(0);
    setDur(Math.max(0, r.duration_ms / 1000));
    void el.play().catch(() => undefined);
  };

  const lessonMap = useMemo(() => new Map(ALL_LESSONS.map((l) => [l.id, l.title])), []);
  const songMap = useMemo(() => new Map(SONGS.map((s) => [s.id, s.title])), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter((r) => {
      if (q && !r.title.toLowerCase().includes(q)) return false;
      if (filter === "lesson") return Boolean(r.lesson_id);
      if (filter === "song") return Boolean(r.song_id);
      if (filter === "free") return !r.lesson_id && !r.song_id;
      if (filter === "shared") return Boolean(r.recital_id);
      return true;
    });
  }, [items, query, filter]);

  const confirmRename = async () => {
    if (!renameItem || !renameVal.trim()) return;
    setBusy(true);
    try {
      await api(`/api/recordings/${renameItem.id}`, "PATCH", { title: renameVal.trim() });
      setRenameItem(null);
      showToast(en ? "Renamed." : "Đã đổi tên.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteItem) return;
    setBusy(true);
    try {
      if (playingId === deleteItem.id) {
        audioRef.current?.pause();
        setPlayingId(null);
      }
      const res = await fetch(`/api/recordings/${deleteItem.id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast(en ? "Failed to delete recording." : "Không thể xoá bản ghi. Vui lòng thử lại.");
        return;
      }
      setDeleteItem(null);
      showToast(en ? "Recording deleted." : "Đã xoá bản ghi.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const createRecital = async () => {
    if (!recitalItem || !recitalTitle.trim()) return;
    setBusy(true);
    try {
      await api("/api/recitals", "POST", { recordingId: recitalItem.id, title: recitalTitle.trim() });
      showToast(en ? "Private recital created." : "Đã tạo buổi biểu diễn (riêng tư).");
      setRecitalItem(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const toggleRecitalShare = async (r: RecItem) => {
    if (!r.recital_id) return;
    setBusy(true);
    try {
      await api("/api/recitals", "PATCH", { id: r.recital_id, active: !r.recital_active });
      showToast(!r.recital_active ? (en ? "Sharing enabled." : "Đã bật chia sẻ link.") : en ? "Sharing disabled." : "Đã tắt chia sẻ link.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const copyShareLink = async (code: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/recital/${code}`);
      showToast(en ? "Share link copied." : "Đã sao chép link chia sẻ.");
    } catch {
      /* ignore */
    }
  };

  const usedMb = (usedBytes / (1024 * 1024)).toFixed(1);
  const quotaMb = (quotaBytes / (1024 * 1024)).toFixed(0);
  const pct = Math.min(100, Math.round((usedBytes / Math.max(1, quotaBytes)) * 100));

  return (
    <div className="flex h-full flex-col card p-4">
      {/* Hidden shared audio element */}
      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={(e) => setCurTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setDur(e.currentTarget.duration);
        }}
        onEnded={() => setPlayingId(null)}
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#F6EDDF]">
          <Icon name="mic" className="h-4 w-4 text-[#CFA55B]" />
          <span>{t("p.recordings")}</span>
          <span className="rounded-full bg-[#171020] px-2 py-0.5 text-[11px] font-semibold text-[#EED9A4] tabular-nums">
            {items?.length ?? 0}
          </span>
        </h2>
      </div>

      {/* Search + filter */}
      <div className="space-y-2 pb-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={en ? "Search recordings..." : "Tìm bản ghi..."}
          className="input !py-1.5 bg-[#171020] text-xs"
        />
        <div className="thin-scroll flex gap-1.5 overflow-x-auto pb-0.5">
          {([
            ["all", en ? "All" : "Tất cả"],
            ["lesson", en ? "Lessons" : "Bài học"],
            ["song", en ? "Pieces" : "Bài nhạc"],
            ["free", en ? "Free" : "Tự do"],
            ["shared", en ? "Shared" : "Đã chia sẻ"],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                filter === k ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {toast && <div className="mb-2 rounded-xl bg-[#5FB3A1]/20 px-3 py-1.5 text-xs text-[#5FB3A1]">{toast}</div>}

      {/* Scrollable list */}
      <div className="thin-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {items === null ? (
          <div className="py-10 text-center text-xs text-muted">{t("c.loading")}</div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#171020] text-[#CFA55B]">
              <Icon name="mic" className="h-6 w-6" />
            </div>
            <p className="text-xs text-muted">
              {items.length === 0
                ? en ? "No recordings yet." : "Chưa có bản ghi nào."
                : en ? "No matching recordings." : "Không có bản ghi phù hợp."}
            </p>
            {items.length === 0 && (
              <button type="button" onClick={onGoRecord} className="rounded-xl bg-[#CFA55B] px-4 py-2.5 text-xs font-semibold text-[#171020]">
                {en ? "Record your first take" : "Ghi bản đầu tiên"}
              </button>
            )}
          </div>
        ) : (
          filtered.map((r) => {
            const isPlaying = playingId === r.id;
            const targetLabel = r.song_id
              ? songMap.get(r.song_id) ?? r.song_id
              : r.lesson_id
                ? lessonMap.get(r.lesson_id) ?? r.lesson_id
                : en ? "Free" : "Tự do";
            const avgScore =
              r.pitch_score !== null && r.rhythm_score !== null && r.tone_score !== null
                ? Math.round((r.pitch_score + r.rhythm_score + r.tone_score) / 3)
                : null;
            return (
              <div key={r.id} className="relative rounded-2xl border border-white/5 bg-[#171020] px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label={isPlaying ? "Pause" : "Play"}
                    onClick={() => togglePlay(r)}
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition ${
                      isPlaying ? "bg-[#CFA55B] text-[#171020]" : "bg-[#2A1B37] text-[#CFA55B]"
                    }`}
                  >
                    <Icon name={isPlaying && audioRef.current && !audioRef.current.paused ? "pause" : "play"} className="h-4 w-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-[#F6EDDF]">{r.title}</span>
                      {r.recital_id && (
                        <span
                          title={r.recital_active ? "Shared" : "Private recital"}
                          className={`text-[10px] font-bold ${r.recital_active ? "text-[#5FB3A1]" : "text-muted"}`}
                        >
                          {r.recital_active ? "●" : "○"}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-muted tabular-nums">
                      <span className="truncate max-w-[110px] rounded bg-[#2A1B37] px-1.5 py-0.5 text-[#EED9A4]">{targetLabel}</span>
                      <span>{fmtDur(r.duration_ms / 1000)}</span>
                      <span>· {relDate(r.created_at, en)}</span>
                      {avgScore !== null && <span className="font-bold text-[#5FB3A1]">{avgScore} pts</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="More actions"
                    onClick={() => setMenuId((m) => (m === r.id ? null : r.id))}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-white/5 hover:text-[#F6EDDF]"
                  >
                    <Icon name="more" className="h-4 w-4" />
                  </button>
                </div>

                {/* Expanded seek bar while playing */}
                {isPlaying && (
                  <div className="mt-2.5 flex items-center gap-2 text-[10px] text-muted tabular-nums">
                    <span>{fmtDur(curTime)}</span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, dur)}
                      step={0.1}
                      value={Math.min(curTime, Math.max(1, dur))}
                      aria-label="Seek recording"
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setCurTime(v);
                        if (audioRef.current) audioRef.current.currentTime = v;
                      }}
                      className="flex-1 accent-[#CFA55B]"
                    />
                    <span>{fmtDur(dur)}</span>
                  </div>
                )}

                {/* Action menu */}
                {menuId === r.id && (
                  <div className="absolute right-2 top-12 z-20 w-48 space-y-0.5 rounded-2xl border border-white/15 bg-[#2A1B37] p-1.5 text-xs shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuId(null);
                        setRenameItem(r);
                        setRenameVal(r.title);
                      }}
                      className="block w-full rounded-xl px-3 py-1.5 text-left hover:bg-white/5"
                    >
                      {en ? "Rename" : "Đổi tên"}
                    </button>
                    {r.recital_id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuId(null);
                            void toggleRecitalShare(r);
                          }}
                          className="block w-full rounded-xl px-3 py-1.5 text-left hover:bg-white/5"
                        >
                          {r.recital_active ? (en ? "Disable share link" : "Tắt chia sẻ link") : en ? "Enable share link" : "Bật chia sẻ link"}
                        </button>
                        {r.share_code && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuId(null);
                              void copyShareLink(r.share_code!);
                            }}
                            className="block w-full rounded-xl px-3 py-1.5 text-left text-[#5FB3A1] hover:bg-white/5"
                          >
                            {en ? "Copy share link" : "Sao chép link"}
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuId(null);
                          setRecitalItem(r);
                          setRecitalTitle(r.title);
                        }}
                        className="block w-full rounded-xl px-3 py-1.5 text-left text-[#EED9A4] hover:bg-white/5"
                      >
                        {en ? "Create virtual recital" : "Tạo buổi biểu diễn"}
                      </button>
                    )}
                    {CLASSES_OPEN && (
                      <Link href="/classes" onClick={() => setMenuId(null)} className="block w-full rounded-xl px-3 py-1.5 text-left hover:bg-white/5">
                        {en ? "Submit to class" : "Nộp cho lớp"}
                      </Link>
                    )}
                    <SaveLink
                      href={`/api/recordings/${r.id}`}
                      name={r.title}
                      onClick={() => setMenuId(null)}
                      className="block w-full rounded-xl px-3 py-1.5 text-left hover:bg-white/5"
                    >
                      {en ? "Download" : "Tải về"}
                    </SaveLink>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuId(null);
                        setDeleteItem(r);
                      }}
                      className="block w-full rounded-xl px-3 py-1.5 text-left text-red-300 hover:bg-red-500/15"
                    >
                      {t("p.delete")}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Storage usage */}
      <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-muted">
        <div className="flex justify-between tabular-nums">
          <span>{en ? "Storage" : "Dung lượng"}</span>
          <span>{usedMb} / {quotaMb} MB</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#171020]">
          <div className="h-full bg-[#CFA55B]" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* Rename Modal */}
      {renameItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-3xl border border-white/15 bg-[#2A1B37] p-5">
            <h3 className="font-display text-lg font-bold">{en ? "Rename recording" : "Đổi tên bản ghi"}</h3>
            <input value={renameVal} onChange={(e) => setRenameVal(e.target.value.slice(0, 80))} className="input bg-[#171020] text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameItem(null)} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs">{en ? "Cancel" : "Huỷ"}</button>
              <button type="button" disabled={busy} onClick={() => void confirmRename()} className="rounded-xl bg-[#CFA55B] px-4 py-2.5 text-xs font-semibold text-[#171020]">{en ? "Save" : "Lưu"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-3xl border border-red-400/40 bg-[#2A1B37] p-5">
            <h3 className="font-display text-lg font-bold text-[#F6EDDF]">{en ? "Delete recording?" : "Xoá bản ghi này?"}</h3>
            <p className="text-xs text-muted">{deleteItem.title}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteItem(null)} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs">{en ? "Cancel" : "Huỷ"}</button>
              <button type="button" disabled={busy} onClick={() => void confirmDelete()} className="rounded-xl bg-red-500 px-4 py-2.5 text-xs font-semibold text-white">{t("p.delete")}</button>
            </div>
          </div>
        </div>
      )}

      {/* Create Recital Modal */}
      {recitalItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-3xl border border-[#CFA55B]/40 bg-[#2A1B37] p-5">
            <h3 className="font-display text-lg font-bold">{en ? "Create virtual recital" : "Tạo buổi biểu diễn ảo"}</h3>
            <p className="text-xs text-muted">
              {en ? "Created as private by default. You can enable link sharing afterwards." : "Mặc định ở chế độ riêng tư. Bạn tự bật chia sẻ link sau khi tạo."}
            </p>
            <input value={recitalTitle} onChange={(e) => setRecitalTitle(e.target.value.slice(0, 80))} className="input bg-[#171020] text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRecitalItem(null)} className="rounded-xl border border-white/15 px-4 py-2.5 text-xs">{en ? "Cancel" : "Huỷ"}</button>
              <button type="button" disabled={busy} onClick={() => void createRecital()} className="rounded-xl bg-[#CFA55B] px-4 py-2.5 text-xs font-semibold text-[#171020]">{en ? "Create" : "Tạo"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
