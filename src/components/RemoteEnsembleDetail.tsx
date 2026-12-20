"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { mixTracksToWav } from "@/lib/audio/mix-wav";
import { useLang, useT } from "@/lib/i18n-client";
import { Recorder } from "@/components/audio/Recorder";

type Track = { id: string; part: string; recording_id: string | null; name: string };
type MixState = { gain: number; pan: number; offsetMs: number };

const DEFAULT_PAN: Record<string, number> = { violin1: -0.35, violin2: -0.1, viola: 0.15, cello: 0.35 };

export function RemoteEnsembleDetail({ projectId }: { projectId: string }) {
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const [proj, setProj] = useState<{ id: string; song_id: string; title: string; invite_code: string | null; isOwner: boolean } | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [mixMap, setMixMap] = useState<Record<string, MixState>>({});
  const [part, setPart] = useState<"violin1" | "violin2" | "viola" | "cello">("violin1");
  const [mixing, setMixing] = useState(false);
  const [wavUrl, setWavUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const r = await fetch(`/api/remote-ensemble/${projectId}`);
    if (!r.ok) {
      setMsg(en ? "You do not have access to this project." : "Bạn không có quyền truy cập dự án này.");
      return;
    }
    const d = (await r.json()) as { project: typeof proj; tracks: Track[] };
    setProj(d.project);
    setTracks(d.tracks);
    setMixMap((prev) => {
      const next = { ...prev };
      for (const tr of d.tracks) next[tr.id] ??= { gain: 0.9, pan: DEFAULT_PAN[tr.part] ?? 0, offsetMs: 0 };
      return next;
    });
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function exportWav() {
    const playable = tracks.filter((tr) => tr.recording_id);
    if (!playable.length) return;
    setMixing(true);
    setMsg(null);
    try {
      const blob = await mixTracksToWav(
        playable.map((tr) => ({
          url: `/api/remote-ensemble/${projectId}/audio/${tr.id}`,
          gain: mixMap[tr.id]?.gain ?? 0.9,
          pan: mixMap[tr.id]?.pan ?? 0,
          offsetMs: mixMap[tr.id]?.offsetMs ?? 0,
        })),
        0.24,
      );
      if (wavUrl) URL.revokeObjectURL(wavUrl);
      setWavUrl(URL.createObjectURL(blob));
    } catch {
      setMsg(en ? "Could not mix tracks." : "Không thể trộn âm thanh lúc này.");
    } finally {
      setMixing(false);
    }
  }

  if (!proj) return <p className="text-sm text-muted">{msg || t("c.loading")}</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/remote-ensemble" className="text-xs text-muted hover:text-gold">← {t("nav.remote")}</Link>
        <h1 className="font-display text-3xl font-bold text-gold">{proj.title}</h1>
        {proj.invite_code && <p className="text-xs text-muted">{t("cl.code")}: <b className="font-mono text-gold">{proj.invite_code}</b></p>}
      </div>

      <div className="rounded-xl border border-gold/30 bg-gold/10 px-4 py-2.5 text-xs text-cream">
        🎧 {en ? "Wear headphones when recording so the backing click does not bleed into your microphone." : "Hãy đeo tai nghe khi thu âm để tiếng đếm nhịp không lọt vào micro."}
      </div>

      {msg && <p className="rounded-xl bg-teal/15 px-4 py-2 text-sm text-teal">{msg}</p>}

      <div className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-lg font-bold">{en ? "Record your part" : "Thu bè của bạn"}</h2>
          <select value={part} onChange={(e) => setPart(e.target.value as typeof part)} className="input !w-auto !py-1.5 text-sm">
            <option value="violin1">Violin 1</option>
            <option value="violin2">Violin 2</option>
            <option value="viola">Viola</option>
            <option value="cello">Cello</option>
          </select>
        </div>
        <Recorder
          songId={proj.song_id}
          defaultTitle={`${proj.title} - ${part}`}
          onSaved={async (recId) => {
            if (proj.invite_code) {
              await api("/api/remote-ensemble", "POST", { action: "join-track", inviteCode: proj.invite_code, part, recordingId: recId });
            }
            setMsg(en ? "Track saved!" : "Đã lưu bản thu bè!");
            await load();
          }}
        />
      </div>

      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl">{en ? "Mix & Export WAV" : "Trộn bè & Xuất file WAV"}</h2>
          <button type="button" onClick={exportWav} disabled={mixing || !tracks.some((tr) => tr.recording_id)} className="btn btn-gold !py-2 text-xs">
            {mixing ? (en ? "Mixing…" : "Đang trộn…") : (en ? "Mix & Generate WAV" : "Trộn & Xuất WAV")}
          </button>
        </div>
        {wavUrl && (
          <div className="space-y-2 rounded-xl border border-teal/40 bg-teal/10 p-3">
            <audio src={wavUrl} controls className="w-full" />
            <a href={wavUrl} download={`${proj.id}-mix.wav`} className="btn btn-ghost !py-1.5 text-xs">
              ⬇ {en ? "Download WAV" : "Tải file WAV"}
            </a>
          </div>
        )}
        <div className="space-y-3">
          {tracks.map((tr) => {
            const m = mixMap[tr.id] ?? { gain: 0.9, pan: 0, offsetMs: 0 };
            return (
              <div key={tr.id} className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>{tr.part.toUpperCase()} · {tr.name}</span>
                  <span className={tr.recording_id ? "text-teal" : "text-muted"}>{tr.recording_id ? (en ? "Recorded" : "Đã thu") : (en ? "Pending" : "Chưa thu")}</span>
                </div>
                {tr.recording_id && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="flex items-center gap-2">
                      <span className="text-muted">Vol</span>
                      <input type="range" min={0} max={150} value={Math.round(m.gain * 100)} onChange={(e) => setMixMap((p) => ({ ...p, [tr.id]: { ...m, gain: Number(e.target.value) / 100 } }))} className="flex-1 accent-[#e2b45b]" />
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="text-muted">Pan</span>
                      <input type="range" min={-100} max={100} value={Math.round(m.pan * 100)} onChange={(e) => setMixMap((p) => ({ ...p, [tr.id]: { ...m, pan: Number(e.target.value) / 100 } }))} className="flex-1 accent-[#5fb3a1]" />
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="text-muted">{m.offsetMs}ms</span>
                      <input type="range" min={-500} max={500} step={10} value={m.offsetMs} onChange={(e) => setMixMap((p) => ({ ...p, [tr.id]: { ...m, offsetMs: Number(e.target.value) } }))} className="flex-1 accent-[#c55d8a]" />
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
