"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { renderStudioMixToWav } from "@/lib/audio/studio-mix";
import { useLang, useT } from "@/lib/i18n-client";
import { DEFAULT_PROJECT_MIX, type ProjectMix, type StudioPayload } from "./remote-ensemble/types";
import { RecordPartTab } from "./remote-ensemble/RecordPartTab";
import { BlockButton, ReportButton } from "./ReportUser";

const LazyTimeline = dynamic(
  () => import("./remote-ensemble/TimelineEditorTab").then((m) => m.TimelineEditorTab),
  { ssr: false, loading: () => <div className="p-8 text-center text-xs text-muted">Loading timeline...</div> },
);
const LazyLiveRoom = dynamic(
  () => import("./remote-ensemble/LiveRoomTab").then((m) => m.LiveRoomTab),
  { ssr: false, loading: () => <div className="p-8 text-center text-xs text-muted">Loading live room...</div> },
);

type StudioTab = "studio" | "record" | "live" | "comments" | "export" | "settings";

export function RemoteEnsembleDetail({ projectId }: { projectId: string }) {
  const t = useT();
  const en = useLang() === "en";
  const [data, setData] = useState<StudioPayload | null>(null);
  const [tab, setTab] = useState<StudioTab>(useSearchParams().get("tab") === "live" ? "live" : "studio");
  const [mixVer, setMixVer] = useState(1);
  const [commentBody, setCommentBody] = useState("");
  const [commentAtSec, setCommentAtSec] = useState(0);
  const [newPartLabel, setNewPartLabel] = useState("");
  const [newPartInstr, setNewPartInstr] = useState("violin");
  const [exportBit, setExportBit] = useState<16 | 24>(16);
  const [exporting, setExporting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/remote-ensemble/${projectId}`, { cache: "no-store" });
    if (!r.ok) {
      setMsg(en ? "Project not found or no access." : "Không tìm thấy dự án hoặc bạn không có quyền truy cập.");
      return;
    }
    const d = (await r.json()) as StudioPayload;
    setData(d);
    setMixVer(d.project.mix_version);
  }, [projectId, en]);

  useEffect(() => {
    void load();
  }, [load]);

  // Presence heartbeat every 20s + refresh online member list
  useEffect(() => {
    const beat = async () => {
      await fetch(`/api/remote-ensemble/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "heartbeat" }),
      }).catch(() => undefined);
      const r = await fetch(`/api/remote-ensemble/${projectId}`, { cache: "no-store" }).catch(() => null);
      if (r?.ok) {
        const d = (await r.json()) as StudioPayload;
        setData((prev) =>
          prev ? { ...prev, members: d.members, comments: d.comments, exports: d.exports, takes: d.takes } : d,
        );
      }
    };
    void beat();
    const id = window.setInterval(() => void beat(), 20_000);
    return () => window.clearInterval(id);
  }, [projectId]);

  if (!data) return <p className="p-6 text-sm text-muted">{msg || t("c.loading")}</p>;

  const proj = data.project;
  const fullMix: ProjectMix = {
    ...DEFAULT_PROJECT_MIX,
    ...(proj.mix ?? {}),
    parts: (proj.mix?.parts as ProjectMix["parts"]) ?? {},
    markers: (proj.mix?.markers as ProjectMix["markers"]) ?? [],
  };
  const canEdit = (proj.myRole === "owner" || proj.myRole === "editor") && proj.status === "open";
  const canRecord = proj.myRole !== "listener" && proj.status === "open";

  const exportMix = async (soloPartId?: string | null, label = "Full Mix") => {
    setExporting(true);
    setMsg(null);
    try {
      const { blob, durationMs, lufs } = await renderStudioMixToWav({
        projectId,
        clips: data.clips,
        partMix: fullMix.parts,
        master: fullMix,
        bitDepth: exportBit,
        sampleRate: 48000,
        soloPartId,
      });
      const qs = new URLSearchParams({ format: `wav-${exportBit}`, label, durationMs: String(durationMs) });
      const res = await fetch(`/api/remote-ensemble/${projectId}/exports?${qs}`, {
        method: "POST",
        headers: { "Content-Type": "audio/wav" },
        body: blob,
      });
      if (res.ok) {
        setMsg(en ? `Export saved (${lufs} LUFS)!` : `Đã xuất và lưu bản trộn (${lufs} LUFS)!`);
        await load();
      } else {
        const { error } = (await res.json().catch(() => ({}))) as { error?: string };
        setMsg(
          error === "project_quota_exceeded"
            ? en ? "This project has no room for more exports." : "Dự án đã hết dung lượng cho bản xuất."
            : error === "too_large"
              ? en ? "The export is over 20 MB. Try 16-bit or a shorter mix." : "Bản xuất vượt quá 20 MB. Hãy thử 16-bit hoặc bản trộn ngắn hơn."
              : en ? "Export failed." : "Lưu bản xuất thất bại.",
        );
      }
    } catch {
      setMsg(en ? "No active clips to export." : "Chưa có clip hoạt động để xuất.");
    } finally {
      setExporting(false);
    }
  };

  const onlineMembers = data.members.filter((m) => m.online);
  const usedMb = (data.projectUsedBytes / (1024 * 1024)).toFixed(1);
  const maxMb = (data.limits.projectMaxBytes / (1024 * 1024)).toFixed(0);

  return (
    <div className="space-y-4">
      {/* data-app-hide: ứng dụng điện thoại đã tự vẽ phần này khi mở tab Live trong khung web */}
      <div data-app-hide className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/remote-ensemble" className="text-xs text-muted hover:text-[#CFA55B]">← {t("nav.remote")}</Link>
          <h1 className="truncate font-display text-2xl font-bold text-[#CFA55B] sm:text-3xl">{proj.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
            <span>{proj.tempo_bpm} BPM · {proj.time_sig}</span>
            <span>· {proj.myRole}</span>
            {proj.invite_code && <span>· {t("cl.code")}: <b className="font-mono text-[#EED9A4]">{proj.invite_code}</b></span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onlineMembers.map((m) => (
            <span key={m.user_id} title={m.display_name} className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#5FB3A1] bg-[#2A1B37] text-[10px] font-bold text-[#5FB3A1]">
              {m.display_name.slice(0, 1).toUpperCase()}
            </span>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div data-app-hide className="thin-scroll flex gap-1.5 overflow-x-auto pb-1">
        {([
          ["studio", en ? "Studio" : "Phòng thu"],
          ["record", en ? "Record Part" : "Thu bè của tôi"],
          ["live", "Live"],
          ["comments", en ? `Comments (${data.comments.length})` : `Bình luận (${data.comments.length})`],
          ["export", en ? "Export & Share" : "Xuất & chia sẻ"],
          ["settings", en ? "Settings" : "Cài đặt"],
        ] as const).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold ${tab === k ? "bg-[#CFA55B] font-bold text-[#171020]" : "bg-[#2A1B37] text-muted"}`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {msg && <div className="rounded-2xl bg-[#5FB3A1]/15 px-4 py-2 text-xs text-[#5FB3A1]">{msg}</div>}

      {tab === "studio" && (
        <LazyTimeline
          projectId={projectId}
          tempoBpm={proj.tempo_bpm}
          timeSig={proj.time_sig}
          parts={data.parts}
          takes={data.takes}
          initialClips={data.clips}
          initialMix={fullMix}
          mixVersion={mixVer}
          canEdit={canEdit}
          onVersionSync={setMixVer}
          onReload={() => void load()}
        />
      )}

      {tab === "record" && (
        <RecordPartTab
          projectId={projectId}
          songId={proj.song_id}
          defaultTempo={proj.tempo_bpm}
          parts={data.parts}
          takes={data.takes}
          canRecord={canRecord}
          onUploaded={() => void load()}
        />
      )}

      {tab === "live" && (
        <LazyLiveRoom
          projectId={projectId}
          defaultTempo={proj.tempo_bpm}
          isOwnerOrEditor={proj.myRole === "owner" || proj.myRole === "editor"}
          isOwner={proj.isOwner}
          myUserId={proj.myUserId}
          parts={data.parts}
          onTakeUploaded={() => void load()}
        />
      )}

      {tab === "comments" && (
        <div className="space-y-3 card p-5">
          <div className="flex flex-wrap gap-2">
            <input type="number" min={0} value={commentAtSec} onChange={(e) => setCommentAtSec(Number(e.target.value) || 0)} className="input w-24 bg-[#171020] text-xs" placeholder="sec" />
            <input value={commentBody} onChange={(e) => setCommentBody(e.target.value)} placeholder={en ? "Add timestamped comment..." : "Thêm bình luận theo thời điểm..."} className="input flex-1 bg-[#171020] text-xs" />
            <button
              type="button"
              onClick={async () => {
                if (!commentBody.trim()) return;
                await fetch(`/api/remote-ensemble/${projectId}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "addComment", atMs: commentAtSec * 1000, body: commentBody.trim() }),
                });
                setCommentBody("");
                await load();
              }}
              className="rounded-xl bg-[#CFA55B] px-4 py-2.5 text-xs font-semibold text-[#171020]"
            >
              {en ? "Post" : "Gửi"}
            </button>
          </div>
          {data.comments.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 rounded-2xl bg-[#171020] px-3 py-2 text-xs">
              <div className="min-w-0">
                <span className="font-mono text-[#CFA55B]">{Math.floor(c.at_ms / 1000)}s</span>
                <b className="ml-2 text-[#F6EDDF]">{c.author_name}:</b> {c.body}
              </div>
              <div className="flex items-center gap-4">
              {c.author_id !== proj.myUserId && (
                <>
                  <ReportButton target={{ type: "comment", id: c.id }} name={c.author_name} />
                  <BlockButton userId={c.author_id} blocked={false} onChange={() => void load()} />
                </>
              )}
              {(proj.isOwner || c.author_id === proj.myUserId) && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/remote-ensemble/${projectId}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "deleteComment", commentId: c.id }),
                    });
                    await load();
                  }}
                  className="inline-flex min-h-9 items-center text-xs text-muted underline underline-offset-4"
                >
                  {en ? "Delete" : "Xóa"}
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/remote-ensemble/${projectId}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "toggleCommentResolved", commentId: c.id, resolved: !c.resolved }),
                    });
                    await load();
                  }}
                  className="inline-flex min-h-9 items-center text-xs text-[#5FB3A1] underline underline-offset-4"
                >
                  {c.resolved ? (en ? "Resolved" : "Đã xử lý") : en ? "Resolve" : "Đánh dấu"}
                </button>
              )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "export" && (
        <div className="space-y-4 card p-5">
          <div className="flex flex-wrap items-center gap-3">
            <select value={exportBit} onChange={(e) => setExportBit(Number(e.target.value) as 16 | 24)} className="input w-auto bg-[#171020] text-xs">
              <option value={16}>WAV 16-bit / 48 kHz</option>
              <option value={24}>WAV 24-bit / 48 kHz</option>
            </select>
            <button type="button" disabled={exporting} onClick={() => void exportMix(null, `${proj.title}-mix`)} className="rounded-xl bg-[#CFA55B] px-5 py-2.5 text-xs font-semibold text-[#171020]">
              {exporting ? (en ? "Rendering..." : "Đang xuất...") : en ? "Export Full Mix" : "Xuất bản trộn"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.parts.map((pt) => (
              <button key={pt.id} type="button" disabled={exporting} onClick={() => void exportMix(pt.id, `${proj.title}-${pt.code}`)} className="rounded-full bg-[#171020] px-3 py-1.5 text-xs text-[#EED9A4]">
                Stem: {pt.label}
              </button>
            ))}
          </div>
          <div className="space-y-2 border-t border-white/10 pt-3">
            {data.exports.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between rounded-2xl bg-[#171020] px-3 py-2 text-xs">
                <span>{ex.label} · {ex.format} · {(ex.size_bytes / 1024).toFixed(0)} KB</span>
                <a href={`/api/remote-ensemble/${projectId}/exports?id=${ex.id}`} className="font-semibold text-[#5FB3A1] underline">
                  {en ? "Download" : "Tải về"}
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="space-y-4 card p-5 text-xs">
          <div className="text-muted tabular-nums">
            {en ? "Project storage:" : "Dung lượng dự án:"} <b className="text-[#EED9A4]">{usedMb} / {maxMb} MB</b>
          </div>

          {proj.isOwner && (
            <div className="flex flex-wrap gap-2">
              <input value={newPartLabel} onChange={(e) => setNewPartLabel(e.target.value)} placeholder={en ? "New part label..." : "Tên bè mới..."} className="input w-48 bg-[#171020] text-xs" />
              <select value={newPartInstr} onChange={(e) => setNewPartInstr(e.target.value)} className="input w-auto bg-[#171020] text-xs">
                {["violin", "viola", "cello", "piano", "bass", "voice", "custom"].map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
              <button
                type="button"
                onClick={async () => {
                  if (!newPartLabel.trim()) return;
                  await fetch(`/api/remote-ensemble/${projectId}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "addPart",
                      code: newPartLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24),
                      label: newPartLabel.trim(),
                      instrument: newPartInstr,
                    }),
                  });
                  setNewPartLabel("");
                  await load();
                }}
                className="rounded-xl bg-[#CFA55B] px-4 py-2.5 font-semibold text-[#171020]"
              >
                + {en ? "Add Part" : "Thêm bè"}
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="font-semibold text-[#EED9A4]">{en ? "Members" : "Thành viên"}</div>
            {data.members.map((m) => (
              <div key={m.user_id} className="flex flex-wrap items-center justify-between gap-x-4 rounded-2xl bg-[#171020] px-3 py-2">
                <span>{m.display_name} {m.online ? "●" : ""}</span>
                <div className="flex items-center gap-4">
                  {m.user_id !== proj.myUserId && (
                    <>
                      <ReportButton target={{ type: "profile", id: m.user_id }} name={m.display_name} />
                      <BlockButton userId={m.user_id} blocked={!!m.blocked} onChange={() => void load()} />
                    </>
                  )}
                  <span className="text-muted">{m.role}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
