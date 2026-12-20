"use client";
import { useState } from "react";
import type { Song } from "@/content/songs";
import { useT } from "@/lib/i18n-client";
import { PlayAlong } from "@/components/audio/PlayAlong";

const TIERS = ["all", "Cơ bản", "Sơ cấp", "Trung cấp", "Nâng cao"] as const;

export function EnsembleLibrary({ songs }: { songs: Song[] }) {
  const t = useT();
  const [tier, setTier] = useState<(typeof TIERS)[number]>("all");
  const list = songs.filter((s) => tier === "all" || s.difficulty === tier);
  const [sel, setSel] = useState(songs[0].id);
  const song = songs.find((s) => s.id === sel) ?? list[0];
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-3 flex flex-wrap gap-2">
          {TIERS.map((k) => (
            <button key={k} onClick={() => setTier(k)} className={`chip !px-3 !py-1.5 ${tier === k ? "!bg-gold !text-ink" : ""}`}>
              {k === "all" ? t("e.all") : t(`tier.${k}`)}
            </button>
          ))}
        </div>
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {list.map((s) => (
            <button key={s.id} onClick={() => setSel(s.id)} className={`card w-52 shrink-0 snap-start p-4 text-left transition ${sel === s.id ? "!border-gold/60 !bg-gold/10" : "hover:border-white/20"}`}>
              <div className="text-xs text-gold">{t(`tier.${s.difficulty}`)}</div>
              <div className="font-semibold">{s.title}</div>
              <div className="truncate text-xs text-muted">{s.composer}</div>
            </button>
          ))}
        </div>
      </div>
      {song && <PlayAlong key={song.id} song={song} />}
    </div>
  );
}
