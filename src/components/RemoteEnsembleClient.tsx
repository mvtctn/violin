"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useT } from "@/lib/i18n-client";
import type { Song } from "@/content/songs";

type Project = {
  id: string;
  song_id: string;
  title: string;
  invite_code: string | null;
  tracks_count: number;
  parts_count?: number;
  recorded_parts_count?: number;
  members_count?: number;
  tempo_bpm?: number;
};

export function RemoteEnsembleClient({ songs }: { songs: Song[] }) {
  const t = useT();
  const [projects, setProjects] = useState<Project[]>([]);
  const [songId, setSongId] = useState(songs[0].id);
  const [title, setTitle] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [part, setPart] = useState<"violin1" | "violin2" | "viola" | "cello">("violin2");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const d = (await fetch("/api/remote-ensemble").then((r) => r.json()).catch(() => ({}))) as { projects?: Project[] };
    setProjects(d.projects ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function create() {
    if (!title.trim()) return;
    try {
      const r = await api<{ inviteCode: string }>("/api/remote-ensemble", "POST", { action: "create", songId, title });
      setTitle("");
      setMsg(t("re.created", { code: r.inviteCode }));
      await load();
    } catch {
      setMsg(t("c.errSave"));
    }
  }

  async function join() {
    if (!joinCode.trim()) return;
    try {
      await api("/api/remote-ensemble", "POST", { action: "join-track", inviteCode: joinCode, part });
      setJoinCode("");
      setMsg(t("re.joined"));
      await load();
    } catch {
      setMsg(t("cl.notFound"));
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-3 p-5">
          <h2 className="font-display text-lg font-bold text-gold">{t("re.createTitle")}</h2>
          <select value={songId} onChange={(e) => setSongId(e.target.value)} className="input">
            {songs.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("re.titlePh")} className="input" />
          <button type="button" onClick={create} className="btn btn-gold !py-2 text-sm">{t("re.createBtn")}</button>
        </div>
        <div className="card space-y-3 p-5">
          <h2 className="font-display text-lg font-bold text-teal">{t("re.joinTitle")}</h2>
          <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder={t("cl.codePh")} className="input font-mono uppercase" />
          <select value={part} onChange={(e) => setPart(e.target.value as typeof part)} className="input">
            <option value="violin1">Violin 1</option>
            <option value="violin2">Violin 2</option>
            <option value="viola">Viola</option>
            <option value="cello">Cello</option>
          </select>
          <button type="button" onClick={join} className="btn btn-ghost !py-2 text-sm">{t("re.joinBtn")}</button>
        </div>
      </div>

      {msg && <p className="rounded-xl bg-teal/15 px-4 py-2 text-sm text-teal">{msg}</p>}

      <div className="card space-y-3 p-5">
        <h2 className="font-display text-xl">{t("re.listTitle")}</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-muted">{t("re.empty")}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {projects.map((p) => (
              <Link key={p.id} href={`/remote-ensemble/${p.id}`} className="block rounded-xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-gold/40">
                <div className="font-semibold">{p.title}</div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                  {p.invite_code && (
                    <span>{t("cl.code")}: <b className="font-mono text-gold">{p.invite_code}</b></span>
                  )}
                  <span>
                    {(p.recorded_parts_count ?? p.tracks_count)}/{p.parts_count ?? 8} {t("re.parts")}
                  </span>
                  {typeof p.tempo_bpm === "number" && <span>{p.tempo_bpm} BPM</span>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
