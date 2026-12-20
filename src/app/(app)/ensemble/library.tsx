"use client";
import { useMemo, useState } from "react";
import type { Song } from "@/content/songs";
import { useLang, useT } from "@/lib/i18n-client";
import { PlayAlong } from "@/components/audio/PlayAlong";

const TIERS = ["all", "Cơ bản", "Sơ cấp", "Trung cấp", "Nâng cao"] as const;

export function EnsembleLibrary({ songs }: { songs: Song[] }) {
  const t = useT();
  const lang = useLang();
  const [tier, setTier] = useState<(typeof TIERS)[number]>("all");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return songs.filter((s) => {
      if (tier !== "all" && s.difficulty !== tier) return false;
      if (!query) return true;
      return s.title.toLowerCase().includes(query) || s.composer.toLowerCase().includes(query);
    });
  }, [songs, tier, q]);
  const [sel, setSel] = useState(songs[0].id);
  const song = songs.find((s) => s.id === sel) ?? list[0];

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {TIERS.map((k) => {
              const count = k === "all" ? songs.length : songs.filter((s) => s.difficulty === k).length;
              return (
                <button key={k} onClick={() => setTier(k)} className={`chip !px-3 !py-1.5 ${tier === k ? "!bg-gold !text-ink" : ""}`}>
                  {k === "all" ? t("e.all") : t(`tier.${k}`)} ({count})
                </button>
              );
            })}
          </div>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={lang === "en" ? "Search piece or composer…" : "Tìm tên bài hoặc tác giả…"}
            className="input !w-full sm:!w-64"
          />
        </div>
        <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <button key={s.id} onClick={() => setSel(s.id)} className={`card p-3.5 text-left transition ${sel === s.id ? "!border-gold/60 !bg-gold/10" : "hover:border-white/20"}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gold">{t(`tier.${s.difficulty}`)}</span>
                <span className="text-muted">{s.beatsPerBar}/4 · {s.bpm} BPM</span>
              </div>
              <div className="mt-0.5 truncate font-semibold">{s.title}</div>
              <div className="truncate text-xs text-muted">{s.composer}</div>
            </button>
          ))}
        </div>
      </div>
      {song && <PlayAlong key={song.id} song={song} />}
    </div>
  );
}
