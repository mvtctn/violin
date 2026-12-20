"use client";
import { useMemo, useRef, useState } from "react";
import type { Song } from "@/content/songs";
import { useLang, useT } from "@/lib/i18n-client";
import { PlayAlong } from "@/components/audio/PlayAlong";
import { Icon } from "@/components/art/Icons";

const TIERS = ["all", "Cơ bản", "Sơ cấp", "Trung cấp", "Nâng cao"] as const;

function formatDuration(s: Song) {
  const sec = Math.round((s.measures.length * s.beatsPerBar * 60) / s.bpm);
  const m = Math.floor(sec / 60);
  const rem = String(sec % 60).padStart(2, "0");
  return `${m}:${rem}`;
}

export function EnsembleLibrary({ songs }: { songs: Song[] }) {
  const t = useT();
  const lang = useLang();
  const en = lang === "en";
  const [tier, setTier] = useState<(typeof TIERS)[number] | "secret-garden">("all");
  const [q, setQ] = useState("");
  const playerRef = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return songs.filter((s) => {
      if (tier === "secret-garden" && !s.composer.toLowerCase().includes("secret garden")) return false;
      else if (tier !== "all" && tier !== "secret-garden" && s.difficulty !== tier) return false;
      if (!query) return true;
      return s.title.toLowerCase().includes(query) || s.composer.toLowerCase().includes(query) || s.description.toLowerCase().includes(query);
    });
  }, [songs, tier, q]);

  const [sel, setSel] = useState(songs[0].id);
  const song = songs.find((s) => s.id === sel) ?? list[0];
  const sgCount = useMemo(() => songs.filter((s) => s.composer.toLowerCase().includes("secret garden")).length, [songs]);

  const tierStyle: Record<Song["difficulty"], string> = {
    "Cơ bản": "bg-amber/15 text-amber border-amber/30",
    "Sơ cấp": "bg-teal/15 text-teal border-teal/30",
    "Trung cấp": "bg-sky-500/15 text-sky-300 border-sky-400/30",
    "Nâng cao": "bg-purple-500/15 text-purple-300 border-purple-400/30",
  };

  function pick(id: string) {
    setSel(id);
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-6">
      <div ref={playerRef} className="scroll-mt-20">
        {song && <PlayAlong key={song.id} song={song} />}
      </div>

      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {TIERS.map((k) => {
              const count = k === "all" ? songs.length : songs.filter((s) => s.difficulty === k).length;
              return (
                <button key={k} onClick={() => setTier(k)} className={`chip !px-3 !py-1.5 text-xs ${tier === k ? "!bg-gold !text-ink" : "hover:bg-white/10"}`}>
                  {k === "all" ? t("e.all") : t(`tier.${k}`)} <span className="opacity-70">({count})</span>
                </button>
              );
            })}
            <button onClick={() => setTier("secret-garden")} className={`chip !px-3 !py-1.5 text-xs ${tier === "secret-garden" ? "!bg-gold !text-ink" : "border-teal/30 text-teal hover:bg-teal/10"}`}>
              Secret Garden <span className="opacity-75">({sgCount})</span>
            </button>
          </div>
          <div className="relative w-full sm:w-72">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={en ? "Search piece, composer, style…" : "Tìm tên bài, tác giả, phong cách…"}
              className="input !py-2 !pr-3 !pl-3 text-sm"
            />
          </div>
        </div>

        {/* Mobile Card List (< sm: iPhone / Android) */}
        <div className="max-h-[420px] divide-y divide-white/5 overflow-y-auto sm:hidden">
          {list.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">{en ? "No matching pieces found." : "Không tìm thấy bản nhạc phù hợp."}</p>
          ) : (
            list.map((s) => {
              const active = s.id === song?.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => pick(s.id)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition ${active ? "bg-gold/12" : "active:bg-white/[0.05]"}`}
                >
                  <div className="min-w-0">
                    <div className={`truncate font-semibold ${active ? "text-gold" : "text-cream"}`}>{s.title}</div>
                    <div className="truncate text-xs text-muted">{s.composer}</div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-cream/75">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${tierStyle[s.difficulty]}`}>{t(`tier.${s.difficulty}`)}</span>
                      <span>~{formatDuration(s)}</span>
                      <span>· {s.bpm} BPM</span>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${active ? "bg-gold text-ink" : "bg-white/10 text-cream/85"}`}>
                    {active ? (en ? "On" : "Đang mở") : en ? "Play" : "Mở"}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Tablet & Desktop SaaS Table (>= sm: iPad / Laptop / Desktop) */}
        <div className="hidden max-h-[440px] overflow-x-auto overflow-y-auto sm:block">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-white/10 bg-[#18121d]/95 text-xs tracking-wider text-muted uppercase backdrop-blur">
              <tr>
                <th className="w-12 px-4 py-3">#</th>
                <th className="px-4 py-3">{en ? "Piece & Composer" : "Tác phẩm & Tác giả"}</th>
                <th className="px-4 py-3">{en ? "Level" : "Trình độ"}</th>
                <th className="px-4 py-3">{en ? "Length" : "Độ dài"}</th>
                <th className="px-4 py-3">{en ? "Meter / Tempo" : "Nhịp / Tốc độ"}</th>
                <th className="px-4 py-3 text-right">{en ? "Action" : "Hành động"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted">
                    {en ? "No matching pieces found." : "Không tìm thấy bản nhạc phù hợp."}
                  </td>
                </tr>
              ) : (
                list.map((s, idx) => {
                  const active = s.id === song?.id;
                  return (
                    <tr
                      key={s.id}
                      onClick={() => pick(s.id)}
                      className={`cursor-pointer transition ${active ? "bg-gold/12" : "hover:bg-white/[0.04]"}`}
                    >
                      <td className="px-4 py-3 font-mono text-xs text-muted">
                        {active ? <Icon name="violin" className="h-4 w-4 text-gold" /> : String(idx + 1).padStart(2, "0")}
                      </td>
                      <td className="px-4 py-3">
                        <div className={`font-semibold ${active ? "text-gold" : "text-cream"}`}>{s.title}</div>
                        <div className="text-xs text-muted">{s.composer}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${tierStyle[s.difficulty]}`}>
                          {t(`tier.${s.difficulty}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-cream/80">
                        {t("pa.bars", { n: s.measures.length })} · ~{formatDuration(s)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">
                        {s.beatsPerBar}/4 · {s.bpm} BPM
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${active ? "bg-gold text-ink" : "bg-white/5 text-cream/80"}`}>
                          {active ? (en ? "Playing" : "Đang chọn") : en ? "Play" : "Mở bài"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
