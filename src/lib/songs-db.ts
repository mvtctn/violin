import { composerFor } from "@/content/localize";
import "server-only";
import { sql } from "./db";
import { BoundedTtlCache, cached } from "./cache";
import type { Lang } from "@/i18n/dict";
import type { Measure, Song } from "@/content/songs";

type DbSongRow = {
  id: string;
  title: string;
  title_en: string | null;
  composer: string;
  origin: "vn" | "world";
  difficulty: Song["difficulty"];
  bpm: number;
  beats_per_bar: number;
  piano_style: Song["piano"];
  cello_style: Song["cello"];
  description: string;
  description_en: string | null;
  measures: Measure[] | string;
};

function withFullLength(s: Song): Song {
  const barSec = (s.beatsPerBar * 60) / s.bpm;
  const targetBars = Math.max(s.measures.length, Math.ceil(135 / barSec));
  if (s.measures.length >= targetBars) return s;
  const body = s.measures.length > 1 ? s.measures.slice(0, -1) : s.measures;
  const end = s.measures[s.measures.length - 1];
  const out: Measure[] = [];
  while (out.length + 1 < targetBars) {
    out.push(...body);
  }
  out.push(end);
  return { ...s, measures: out };
}

const g = globalThis as unknown as { __violinSongsCache?: BoundedTtlCache<DbSongRow[]> };
function songsCache() {
  if (!g.__violinSongsCache) g.__violinSongsCache = new BoundedTtlCache<DbSongRow[]>(2, 60_000);
  return g.__violinSongsCache;
}

export function invalidateSongsCache() {
  songsCache().clear();
}

async function fetchRawSongs(): Promise<DbSongRow[]> {
  return cached(songsCache(), "all_active", async () => {
    const rows = await sql()<DbSongRow[]>`
      SELECT id, title, title_en, composer, origin, difficulty, bpm, beats_per_bar,
             piano_style, cello_style, description, description_en, measures
      FROM songs
      WHERE is_active = true
      ORDER BY sort_order ASC, title ASC
    `;
    return rows;
  });
}

function mapRow(r: DbSongRow, lang: Lang): Song & { origin: "vn" | "world" } {
  const parsedMeasures: Measure[] =
    typeof r.measures === "string" ? (JSON.parse(r.measures) as Measure[]) : r.measures;
  const base: Song = {
    id: r.id,
    title: lang === "en" && r.title_en ? r.title_en : r.title,
    composer: composerFor(r.composer, lang),
    difficulty: r.difficulty,
    bpm: r.bpm,
    beatsPerBar: r.beats_per_bar,
    piano: r.piano_style,
    cello: r.cello_style,
    description: lang === "en" && r.description_en ? r.description_en : r.description,
    measures: parsedMeasures,
  };
  return { ...withFullLength(base), origin: r.origin };
}

export async function getSongsFromDb(lang: Lang = "vi"): Promise<(Song & { origin: "vn" | "world" })[]> {
  const rows = await fetchRawSongs();
  return rows.map((r) => mapRow(r, lang));
}

export async function getSongByIdFromDb(id: string, lang: Lang = "vi"): Promise<(Song & { origin: "vn" | "world" }) | null> {
  const rows = await fetchRawSongs();
  const hit = rows.find((r) => r.id === id);
  return hit ? mapRow(hit, lang) : null;
}
