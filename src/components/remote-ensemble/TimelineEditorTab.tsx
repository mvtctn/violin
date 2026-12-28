"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HistoryStack, snapMs, splitClipAt, type ClipData } from "@/lib/ensemble-dsp";
import { renderStudioMixToWav } from "@/lib/audio/studio-mix";
import { useLang } from "@/lib/i18n-client";
import { Icon } from "@/components/art/Icons";
import {
  DEFAULT_PART_MIX,
  EQ_PRESETS,
  type ClipItem,
  type PartItem,
  type PartMixSettings,
  type ProjectMix,
  type TakeItem,
} from "./types";

function WaveformCanvas({ peaks, color }: { peaks: number[]; color: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    const n = peaks.length || 1;
    const barW = Math.max(1, w / n);
    for (let i = 0; i < peaks.length; i++) {
      const amp = Math.max(0.06, peaks[i] / 100);
      const bh = amp * h * 0.85;
      ctx.fillRect(i * barW, (h - bh) / 2, Math.max(1, barW - 0.5), bh);
    }
  }, [peaks, color]);
  return <canvas ref={ref} width={320} height={44} className="h-full w-full opacity-85" />;
}

export function TimelineEditorTab({
  projectId,
  tempoBpm,
  timeSig,
  parts,
  takes,
  initialClips,
  initialMix,
  mixVersion,
  canEdit,
  onVersionSync,
  onReload,
}: {
  projectId: string;
  tempoBpm: number;
  timeSig: string;
  parts: PartItem[];
  takes: TakeItem[];
  initialClips: ClipItem[];
  initialMix: ProjectMix;
  mixVersion: number;
  canEdit: boolean;
  onVersionSync: (v: number) => void;
  onReload: () => void;
}) {
  const en = useLang() === "en";
  const beatsPerBar = Number(timeSig.split("/")[0]) || 4;
  const [clips, setClips] = useState<ClipItem[]>(initialClips);
  const [mix, setMix] = useState<ProjectMix>(initialMix);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(parts[0]?.id ?? null);
  const [playheadMs, setPlayheadMs] = useState(0);
  const [pxPerSec, setPxPerSec] = useState(48);
  const [grid, setGrid] = useState<"bar" | "beat" | "eighth" | "off">("beat");
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "conflict" | "error">("saved");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const histRef = useRef(new HistoryStack<{ clips: ClipItem[]; mix: ProjectMix }>(100));
  const saveTimerRef = useRef<number>(0);
  const dirtyRef = useRef(false);
  const verRef = useRef(mixVersion);
  verRef.current = mixVersion;
  const dragRef = useRef<{
    clipId: string;
    mode: "move" | "trimL" | "trimR" | "fadeIn" | "fadeOut";
    startX: number;
    orig: ClipItem;
    takeMaxMs: number;
  } | null>(null);

  // Never clobber unsaved local edits when the parent polls/reloads project state.
  useEffect(() => {
    if (!dirtyRef.current) setClips(initialClips);
  }, [initialClips]);
  useEffect(() => {
    if (!dirtyRef.current) setMix(initialMix);
  }, [initialMix]);

  const takeMap = useMemo(() => new Map(takes.map((t) => [t.id, t])), [takes]);

  const flushSave = useCallback(
    async (nextClips: ClipItem[], nextMix: ProjectMix) => {
      if (!canEdit) return;
      setSaveStatus("saving");
      try {
        const res = await fetch(`/api/remote-ensemble/${projectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "saveMix",
            expectedVersion: verRef.current,
            mix: nextMix,
            clips: nextClips.map((c, idx) => ({
              partId: c.part_id,
              takeId: c.take_id,
              startMs: c.start_ms,
              inMs: c.in_ms,
              outMs: c.out_ms,
              gainDb: c.gain_db,
              fadeInMs: c.fade_in_ms,
              fadeOutMs: c.fade_out_ms,
              muted: c.muted,
              sortOrder: idx,
            })),
          }),
        });
        if (res.status === 409) {
          setSaveStatus("conflict");
          return;
        }
        if (!res.ok) {
          setSaveStatus("error");
          return;
        }
        const d = (await res.json()) as { mixVersion?: number };
        if (d.mixVersion) {
          verRef.current = d.mixVersion;
          onVersionSync(d.mixVersion);
        }
        dirtyRef.current = false;
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    },
    [canEdit, projectId, onVersionSync],
  );

  const scheduleSave = useCallback(
    (nextClips: ClipItem[], nextMix: ProjectMix) => {
      if (!canEdit) return;
      dirtyRef.current = true;
      setSaveStatus("saving");
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => void flushSave(nextClips, nextMix), 1800);
    },
    [canEdit, flushSave],
  );

  const commit = useCallback(
    (nextClips: ClipItem[], nextMix: ProjectMix) => {
      histRef.current.push({ clips, mix });
      setClips(nextClips);
      setMix(nextMix);
      scheduleSave(nextClips, nextMix);
    },
    [clips, mix, scheduleSave],
  );

  const undo = useCallback(() => {
    const prev = histRef.current.undo({ clips, mix });
    if (prev) {
      setClips(prev.clips);
      setMix(prev.mix);
      scheduleSave(prev.clips, prev.mix);
    }
  }, [clips, mix, scheduleSave]);

  const redo = useCallback(() => {
    const next = histRef.current.redo({ clips, mix });
    if (next) {
      setClips(next.clips);
      setMix(next.mix);
      scheduleSave(next.clips, next.mix);
    }
  }, [clips, mix, scheduleSave]);

  const beginClipDrag = (
    e: React.PointerEvent,
    clip: ClipItem,
    mode: "move" | "trimL" | "trimR" | "fadeIn" | "fadeOut",
  ) => {
    if (!canEdit) return;
    // Màn hình cảm ứng: vuốt lên đoạn chưa chọn là để cuộn; chạm chọn trước rồi mới kéo được
    if (e.pointerType === "touch" && selectedClipId !== clip.id) return;
    e.stopPropagation();
    const tk = takeMap.get(clip.take_id);
    const takeMaxMs = Math.max(clip.out_ms, tk?.duration_ms ?? clip.out_ms);
    histRef.current.push({ clips, mix });
    dragRef.current = { clipId: clip.id, mode, startX: e.clientX, orig: { ...clip }, takeMaxMs };
    setSelectedClipId(clip.id);
    setSelectedPartId(clip.part_id);
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const dr = dragRef.current;
      if (!dr) return;
      const dxMs = Math.round(((e.clientX - dr.startX) / Math.max(10, pxPerSec)) * 1000);
      const { orig, mode, takeMaxMs, clipId } = dr;
      const dur = Math.max(50, orig.out_ms - orig.in_ms);
      setClips((prev) =>
        prev.map((c) => {
          if (c.id !== clipId) return c;
          if (mode === "move") {
            const raw = Math.max(0, orig.start_ms + dxMs);
            return { ...c, start_ms: snapMs(raw, tempoBpm, beatsPerBar, grid) };
          }
          if (mode === "trimL") {
            const maxDelta = orig.out_ms - orig.in_ms - 50;
            const delta = Math.max(-orig.in_ms, Math.min(maxDelta, dxMs));
            return { ...c, in_ms: orig.in_ms + delta, start_ms: Math.max(0, orig.start_ms + delta) };
          }
          if (mode === "trimR") {
            const nextOut = Math.max(orig.in_ms + 50, Math.min(takeMaxMs, orig.out_ms + dxMs));
            return { ...c, out_ms: nextOut };
          }
          if (mode === "fadeIn") {
            return { ...c, fade_in_ms: Math.max(0, Math.min(dur, orig.fade_in_ms + dxMs)) };
          }
          return { ...c, fade_out_ms: Math.max(0, Math.min(dur, orig.fade_out_ms - dxMs)) };
        }),
      );
    };
    const onUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setClips((latest) => {
        scheduleSave(latest, mix);
        return latest;
      });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp); // hệ thống giành cử chỉ thì cũng phải thả đoạn ra
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [pxPerSec, tempoBpm, beatsPerBar, grid, mix, scheduleSave]);

  const partMixOf = (partId: string): PartMixSettings => mix.parts[partId] ?? DEFAULT_PART_MIX;
  const patchPartMix = (partId: string, patch: Partial<PartMixSettings>) => {
    const nextMix: ProjectMix = {
      ...mix,
      parts: { ...mix.parts, [partId]: { ...partMixOf(partId), ...patch } },
    };
    commit(clips, nextMix);
  };

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;

  const splitSelected = () => {
    if (!selectedClip) return;
    const asData: ClipData = {
      id: selectedClip.id,
      partId: selectedClip.part_id,
      takeId: selectedClip.take_id,
      startMs: selectedClip.start_ms,
      inMs: selectedClip.in_ms,
      outMs: selectedClip.out_ms,
      gainDb: selectedClip.gain_db,
      fadeInMs: selectedClip.fade_in_ms,
      fadeOutMs: selectedClip.fade_out_ms,
      muted: selectedClip.muted,
      sortOrder: selectedClip.sort_order,
    };
    const res = splitClipAt(asData, playheadMs, crypto.randomUUID());
    if (!res) return;
    const [L, R] = res;
    const next = clips.flatMap((c) =>
      c.id === selectedClip.id
        ? [
            { ...c, out_ms: L.outMs, fade_out_ms: L.fadeOutMs },
            {
              ...c,
              id: R.id,
              start_ms: R.startMs,
              in_ms: R.inMs,
              fade_in_ms: R.fadeInMs,
            },
          ]
        : [c],
    );
    commit(next, mix);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key === "=" || e.key === "+") {
        setPxPerSec((z) => Math.min(180, z + 12));
      } else if (e.key === "-") {
        setPxPerSec((z) => Math.max(20, z - 12));
      } else if (e.key.toLowerCase() === "s" && selectedClip) {
        e.preventDefault();
        splitSelected();
      } else if (e.key === "Delete" && selectedClip && canEdit) {
        e.preventDefault();
        commit(clips.filter((c) => c.id !== selectedClip.id), mix);
        setSelectedClipId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const renderPreview = async () => {
    if (!clips.length) return;
    setPreviewing(true);
    try {
      const { blob } = await renderStudioMixToWav({
        projectId,
        clips,
        partMix: mix.parts,
        master: mix,
        bitDepth: 16,
        sampleRate: 48000,
      });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(blob));
    } finally {
      setPreviewing(false);
    }
  };

  const maxEndSec = Math.max(
    16,
    ...clips.map((c) => (c.start_ms + Math.max(0, c.out_ms - c.in_ms)) / 1000 + 2),
  );
  const totalW = Math.round(maxEndSec * pxPerSec);
  const barSec = (beatsPerBar * 60) / Math.max(1, tempoBpm);
  const barsCount = Math.ceil(maxEndSec / barSec);

  const selPm = selectedPartId ? partMixOf(selectedPartId) : DEFAULT_PART_MIX;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#2A1B37] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={previewing || clips.length === 0}
            onClick={() => void renderPreview()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#CFA55B] px-4 font-bold text-[#171020] disabled:opacity-40"
          >
            <Icon name="play" className="h-3.5 w-3.5" />
            {previewing ? (en ? "Rendering..." : "Đang trộn...") : en ? "Preview Mix" : "Nghe bản trộn"}
          </button>
          <button type="button" onClick={undo} className="rounded-full bg-[#171020] px-3 py-1.5 text-muted hover:text-[#F6EDDF]">↶</button>
          <button type="button" onClick={redo} className="rounded-full bg-[#171020] px-3 py-1.5 text-muted hover:text-[#F6EDDF]">↷</button>
          <select value={grid} onChange={(e) => setGrid(e.target.value as typeof grid)} className="rounded-full bg-[#171020] px-2.5 py-1 text-xs">
            <option value="bar">{en ? "Snap: Bar" : "Lưới: Ô nhịp"}</option>
            <option value="beat">{en ? "Snap: Beat" : "Lưới: Phách"}</option>
            <option value="eighth">{en ? "Snap: 1/8" : "Lưới: Móc đơn"}</option>
            <option value="off">{en ? "Snap: Off" : "Lưới: Tắt"}</option>
          </select>
          <button type="button" onClick={() => setPxPerSec((z) => Math.max(20, z - 12))} className="rounded-full bg-[#171020] px-2.5 py-1">−</button>
          <button type="button" onClick={() => setPxPerSec((z) => Math.min(180, z + 12))} className="rounded-full bg-[#171020] px-2.5 py-1">+</button>
        </div>

        <div className="flex items-center gap-2">
          {saveStatus === "saving" && <span className="text-[#EED9A4]">{en ? "Saving..." : "Đang lưu..."}</span>}
          {saveStatus === "saved" && <span className="text-[#5FB3A1]">✓ v{mixVersion}</span>}
          {saveStatus === "conflict" && (
            <button type="button" onClick={onReload} className="rounded-full bg-[#C55D8A] px-3 py-1 font-bold text-white">
              {en ? "Version conflict — Reload" : "Có người vừa sửa — Tải lại"}
            </button>
          )}
        </div>
      </div>

      {previewUrl && (
        <div className="rounded-2xl border border-[#5FB3A1]/40 bg-[#171020] px-4 py-2">
          <audio src={previewUrl} controls className="w-full" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 px-1 text-[10px] text-muted">
        <span>{en ? "Drag clip body to move · edges to trim · top corners to fade" : "Kéo thân clip để dời · kéo mép để cắt · kéo góc trên để fade"}</span>
        <span className="rounded-full border border-white/10 px-2 py-0.5">{en ? "Punch-in / Loop / WebCodecs: Coming soon" : "Thu chèn / Lặp đoạn / WebCodecs: Sắp có"}</span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
        {/* Timeline lanes */}
        <div className="thin-scroll overflow-x-auto rounded-3xl border border-white/10 bg-[#171020] p-3">
          {/* Ruler */}
          <div className="mb-2 flex">
            <div className="w-40 shrink-0 text-[10px] font-semibold text-muted uppercase">{en ? "Tracks" : "Các bè"}</div>
            <div
              className="relative h-6 shrink-0 cursor-pointer border-b border-white/10"
              style={{ width: totalW }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ms = ((e.clientX - rect.left) / pxPerSec) * 1000;
                setPlayheadMs(snapMs(ms, tempoBpm, beatsPerBar, grid));
              }}
            >
              {Array.from({ length: barsCount }).map((_, i) => (
                <div
                  key={i}
                  className="absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[10px] text-muted tabular-nums"
                  style={{ left: Math.round(i * barSec * pxPerSec) }}
                >
                  {i + 1}
                </div>
              ))}
              <div className="absolute top-0 bottom-0 w-0.5 bg-[#CFA55B]" style={{ left: (playheadMs / 1000) * pxPerSec }} />
            </div>
          </div>

          {/* Part rows */}
          <div className="space-y-2">
            {parts.map((pt) => {
              const pm = partMixOf(pt.id);
              const partClips = clips.filter((c) => c.part_id === pt.id);
              const isSel = selectedPartId === pt.id;
              return (
                <div key={pt.id} className="flex items-stretch">
                  <div
                    onClick={() => setSelectedPartId(pt.id)}
                    className={`w-40 shrink-0 cursor-pointer rounded-l-2xl border-r border-white/10 p-2 text-xs ${
                      isSel ? "bg-[#2A1B37]" : "bg-[#2A1B37]/60"
                    }`}
                  >
                    <div className="truncate font-bold text-[#F6EDDF]">{pt.label}</div>
                    <div className="mt-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          patchPartMix(pt.id, { muted: !pm.muted });
                        }}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${pm.muted ? "bg-[#C55D8A] text-white" : "bg-[#171020] text-muted"}`}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          patchPartMix(pt.id, { solo: !pm.solo });
                        }}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${pm.solo ? "bg-[#CFA55B] text-[#171020]" : "bg-[#171020] text-muted"}`}
                      >
                        S
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={150}
                        value={Math.round(pm.gain * 100)}
                        aria-label="Volume"
                        onChange={(e) => patchPartMix(pt.id, { gain: Number(e.target.value) / 100 })}
                        className="ml-1 w-16 accent-[#CFA55B]"
                      />
                    </div>
                  </div>

                  <div className="relative h-14 shrink-0 overflow-hidden rounded-r-2xl bg-black/25" style={{ width: totalW }}>
                    {partClips.map((c) => {
                      const tk = takeMap.get(c.take_id);
                      const durMs = Math.max(50, c.out_ms - c.in_ms);
                      const left = (c.start_ms / 1000) * pxPerSec;
                      const width = Math.max(24, (durMs / 1000) * pxPerSec);
                      const active = selectedClipId === c.id;
                      const fadeInW = Math.min(width / 2, (c.fade_in_ms / 1000) * pxPerSec);
                      const fadeOutW = Math.min(width / 2, (c.fade_out_ms / 1000) * pxPerSec);
                      return (
                        <div
                          key={c.id}
                          role="button"
                          tabIndex={0}
                          onPointerDown={(e) => beginClipDrag(e, c, "move")}
                          onClick={() => {
                            setSelectedClipId(c.id);
                            setSelectedPartId(pt.id);
                          }}
                          style={{ left, width }}
                          title={en ? "Drag body to move, edges to trim, top corners to fade" : "Kéo thân để dời, kéo mép để cắt, kéo góc trên để fade"}
                          className={`group absolute top-1 bottom-1 select-none overflow-hidden rounded-xl border px-1 text-left ${
                            canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                          } ${active ? `border-[#CFA55B] bg-[#5FB3A1]/25 ${canEdit ? "touch-none" : ""}` : "border-[#5FB3A1]/40 bg-[#2A1B37]"}`}
                        >
                          <WaveformCanvas peaks={tk?.peaks ?? [20, 40, 30, 50]} color={active ? "#CFA55B" : "#5FB3A1"} />
                          {fadeInW > 2 && (
                            <div
                              className="pointer-events-none absolute top-0 bottom-0 left-0 bg-[#171020]/55"
                              style={{ width: fadeInW, clipPath: "polygon(0 0, 100% 0, 0 100%)" }}
                            />
                          )}
                          {fadeOutW > 2 && (
                            <div
                              className="pointer-events-none absolute top-0 right-0 bottom-0 bg-[#171020]/55"
                              style={{ width: fadeOutW, clipPath: "polygon(0 0, 100% 0, 100% 100%)" }}
                            />
                          )}
                          {canEdit && (
                            <>
                              <div
                                onPointerDown={(e) => beginClipDrag(e, c, "trimL")}
                                className={`absolute top-2 bottom-0 left-0 w-2 cursor-ew-resize bg-[#CFA55B]/0 hover:bg-[#CFA55B]/60 pointer-coarse:w-5 ${active ? "pointer-coarse:bg-[#CFA55B]/45" : ""}`}
                                aria-label="Trim start"
                              />
                              <div
                                onPointerDown={(e) => beginClipDrag(e, c, "trimR")}
                                className={`absolute top-2 right-0 bottom-0 w-2 cursor-ew-resize bg-[#CFA55B]/0 hover:bg-[#CFA55B]/60 pointer-coarse:w-5 ${active ? "pointer-coarse:bg-[#CFA55B]/45" : ""}`}
                                aria-label="Trim end"
                              />
                              <div
                                onPointerDown={(e) => beginClipDrag(e, c, "fadeIn")}
                                className={`absolute top-0 left-0 h-3 w-3 cursor-ew-resize rounded-br bg-[#EED9A4]/75 opacity-0 group-hover:opacity-100 pointer-coarse:h-5 pointer-coarse:w-5 ${active ? "pointer-coarse:opacity-100" : ""}`}
                                title={en ? "Drag fade in" : "Kéo fade vào"}
                              />
                              <div
                                onPointerDown={(e) => beginClipDrag(e, c, "fadeOut")}
                                className={`absolute top-0 right-0 h-3 w-3 cursor-ew-resize rounded-bl bg-[#EED9A4]/75 opacity-0 group-hover:opacity-100 pointer-coarse:h-5 pointer-coarse:w-5 ${active ? "pointer-coarse:opacity-100" : ""}`}
                                title={en ? "Drag fade out" : "Kéo fade ra"}
                              />
                            </>
                          )}
                        </div>
                      );
                    })}
                    <div className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#CFA55B]/70" style={{ left: (playheadMs / 1000) * pxPerSec }} />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-2 text-[10px] text-muted md:hidden">
            {en ? "Tip: use desktop for full multitrack editing." : "Gợi ý: dùng máy tính để chỉnh sửa timeline đầy đủ."}
          </p>
        </div>

        {/* FX & Selected Clip Inspector */}
        <div className="space-y-3 rounded-3xl border border-white/10 bg-[#2A1B37] p-4 text-xs">
          <div className="font-display text-base font-bold text-[#EED9A4]">
            {en ? "Track FX & Mix" : "Hiệu ứng bè & Mix"}
          </div>

          {selectedPartId && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1">
                {Object.entries(EQ_PRESETS).map(([k, p]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() =>
                      patchPartMix(selectedPartId, {
                        hpfHz: p.hpfHz,
                        eqLowDb: p.low,
                        eqMidDb: p.mid,
                        eqHighDb: p.high,
                      })
                    }
                    className="rounded-full bg-[#171020] px-2 py-0.5 text-[10px] text-[#EED9A4]"
                  >
                    {en ? p.labelEn : p.labelVi}
                  </button>
                ))}
              </div>
              <label className="block text-muted">
                Pan: {selPm.pan.toFixed(2)}
                <input type="range" min={-100} max={100} value={Math.round(selPm.pan * 100)} onChange={(e) => patchPartMix(selectedPartId, { pan: Number(e.target.value) / 100 })} className="w-full accent-[#5FB3A1]" />
              </label>
              <label className="block text-muted">
                HPF: {selPm.hpfHz} Hz
                <input type="range" min={40} max={200} value={selPm.hpfHz} onChange={(e) => patchPartMix(selectedPartId, { hpfHz: Number(e.target.value) })} className="w-full accent-[#CFA55B]" />
              </label>
              <label className="block text-muted">
                EQ Low/Mid/High: {selPm.eqLowDb}/{selPm.eqMidDb}/{selPm.eqHighDb} dB
                <input type="range" min={-6} max={6} step={0.5} value={selPm.eqMidDb} onChange={(e) => patchPartMix(selectedPartId, { eqMidDb: Number(e.target.value) })} className="w-full accent-[#C55D8A]" />
              </label>
              <label className="block text-muted">
                {en ? "Reverb send" : "Độ vang"}: {Math.round(selPm.reverbSend * 100)}%
                <input type="range" min={0} max={100} value={Math.round(selPm.reverbSend * 100)} onChange={(e) => patchPartMix(selectedPartId, { reverbSend: Number(e.target.value) / 100 })} className="w-full accent-[#5FB3A1]" />
              </label>
              <label className="block text-muted">
                {en ? "Noise gate" : "Cổng chặn nhiễu"}: {(selPm.gateThresholdDb ?? -70) <= -65 ? (en ? "Off" : "Tắt") : `${selPm.gateThresholdDb} dB`}
                <input
                  type="range"
                  min={-70}
                  max={-20}
                  step={2}
                  value={selPm.gateThresholdDb ?? -70}
                  onChange={(e) => patchPartMix(selectedPartId, { gateThresholdDb: Number(e.target.value) })}
                  className="w-full accent-[#EED9A4]"
                />
              </label>
              {canEdit && takes.some((t) => t.part_id === selectedPartId) && (
                <div className="space-y-1.5 border-t border-white/10 pt-2">
                  <div className="text-[10px] font-semibold text-[#EED9A4] uppercase">
                    {en ? "Comping — Add take at playhead" : "Ghép take tại playhead"}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {takes
                      .filter((t) => t.part_id === selectedPartId)
                      .slice(0, 6)
                      .map((tk, i, arr) => (
                        <button
                          key={tk.id}
                          type="button"
                          onClick={() => {
                            const newClip: ClipItem = {
                              id: crypto.randomUUID(),
                              part_id: selectedPartId,
                              take_id: tk.id,
                              start_ms: Math.max(0, playheadMs),
                              in_ms: Math.max(0, Math.min(tk.duration_ms - 50, tk.latency_ms)),
                              out_ms: Math.max(100, tk.duration_ms),
                              gain_db: 0,
                              fade_in_ms: 15,
                              fade_out_ms: 15,
                              muted: false,
                              sort_order: clips.length,
                            };
                            commit([...clips, newClip], mix);
                            setSelectedClipId(newClip.id);
                          }}
                          className="rounded-full border border-[#5FB3A1]/40 bg-[#171020] px-2 py-0.5 text-[10px] text-[#5FB3A1] hover:bg-[#5FB3A1]/15"
                        >
                          + Take #{arr.length - i}
                        </button>
                      ))}
                  </div>
                </div>
              )}
              <label className="flex items-center justify-between text-muted">
                <span>Compressor</span>
                <select value={selPm.compPreset} onChange={(e) => patchPartMix(selectedPartId, { compPreset: e.target.value as PartMixSettings["compPreset"] })} className="rounded bg-[#171020] px-2 py-1 text-[11px] text-[#F6EDDF]">
                  <option value="off">Off</option>
                  <option value="gentle">Gentle</option>
                  <option value="firm">Firm</option>
                </select>
              </label>
            </div>
          )}

          {selectedClip && canEdit && (
            <div className="space-y-2 border-t border-white/10 pt-2.5">
              <div className="font-semibold text-[#F6EDDF]">{en ? "Selected Clip" : "Clip đang chọn"}</div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={splitSelected} className="rounded-full bg-[#171020] px-2.5 py-1 text-[11px]">{en ? "Split (S)" : "Tách (S)"}</button>
                <button
                  type="button"
                  onClick={() => {
                    const dup = { ...selectedClip, id: crypto.randomUUID(), start_ms: selectedClip.start_ms + (selectedClip.out_ms - selectedClip.in_ms) };
                    commit([...clips, dup], mix);
                  }}
                  className="rounded-full bg-[#171020] px-2.5 py-1 text-[11px]"
                >
                  {en ? "Duplicate" : "Nhân bản"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commit(clips.filter((c) => c.id !== selectedClip.id), mix);
                    setSelectedClipId(null);
                  }}
                  className="rounded-full bg-red-500/20 px-2.5 py-1 text-[11px] text-red-300"
                >
                  {en ? "Delete" : "Xoá"}
                </button>
              </div>
              <label className="block text-muted">
                Start: {(selectedClip.start_ms / 1000).toFixed(2)}s
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={selectedClip.start_ms}
                  onChange={(e) => commit(clips.map((c) => (c.id === selectedClip.id ? { ...c, start_ms: Math.max(0, Number(e.target.value) || 0) } : c)), mix)}
                  className="input !py-1 mt-0.5 bg-[#171020] text-xs"
                />
              </label>
              <label className="block text-muted">
                Gain: {selectedClip.gain_db} dB
                <input
                  type="range"
                  min={-24}
                  max={12}
                  step={1}
                  value={selectedClip.gain_db}
                  onChange={(e) => commit(clips.map((c) => (c.id === selectedClip.id ? { ...c, gain_db: Number(e.target.value) } : c)), mix)}
                  className="w-full accent-[#CFA55B]"
                />
              </label>
            </div>
          )}

          <div className="space-y-2 border-t border-white/10 pt-2.5">
            <label className="flex items-center justify-between text-muted">
              <span>{en ? "Room IR" : "Phòng vang"}</span>
              <select value={mix.masterRoom} onChange={(e) => commit(clips, { ...mix, masterRoom: e.target.value as ProjectMix["masterRoom"] })} className="rounded bg-[#171020] px-2 py-1 text-[11px] text-[#F6EDDF]">
                <option value="practice">{en ? "Practice" : "Phòng tập"}</option>
                <option value="hall">{en ? "Hall" : "Hòa nhạc"}</option>
                <option value="cathedral">{en ? "Cathedral" : "Nhà thờ"}</option>
              </select>
            </label>
            <label className="flex items-center justify-between">
              <span className="text-muted">{en ? "Normalize −16 LUFS" : "Chuẩn hoá −16 LUFS"}</span>
              <input type="checkbox" checked={mix.normalizeLufs} onChange={(e) => commit(clips, { ...mix, normalizeLufs: e.target.checked })} className="accent-[#5FB3A1]" />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
