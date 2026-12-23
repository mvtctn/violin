import { composerFor } from "@/content/localize";
import "server-only";
import { sql } from "./db";
import { BoundedTtlCache, cached } from "./cache";
import type { Lang } from "@/i18n/dict";
import type { Measure, Song, SongInfo } from "@/content/songs";
import { withExcerptFlag } from "./song-length";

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
  created_at: Date;
};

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
             piano_style, cello_style, description, description_en, measures, created_at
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
    composer: r.composer,
    difficulty: r.difficulty,
    bpm: r.bpm,
    beatsPerBar: r.beats_per_bar,
    piano: r.piano_style,
    cello: r.cello_style,
    description: lang === "en" && r.description_en ? r.description_en : r.description,
    measures: parsedMeasures,
  };
  // Nhận diện trích đoạn theo tên tác giả gốc, xong mới dịch tên
  return { ...withExcerptFlag(base), composer: composerFor(r.composer, lang), origin: r.origin };
}

export async function getSongsFromDb(lang: Lang = "vi"): Promise<(Song & { origin: "vn" | "world" })[]> {
  const rows = await fetchRawSongs();
  return rows.map((r) => mapRow(r, lang));
}

/** Danh sách bài không kèm nốt nhạc, để gửi xuống trình duyệt. Mở bài nào thì tải bài đó qua /api/songs/[id]. */
export async function getSongListFromDb(lang: Lang = "vi"): Promise<SongInfo[]> {
  return (await getSongsFromDb(lang)).map(({ measures, ...s }) => ({ ...s, bars: measures.length }));
}

/** Mã bài và ngày đưa lên, cho sitemap. */
export async function getSongDates(): Promise<{ id: string; createdAt: Date }[]> {
  return (await fetchRawSongs()).map((r) => ({ id: r.id, createdAt: r.created_at }));
}

export async function getSongByIdFromDb(id: string, lang: Lang = "vi"): Promise<(Song & { origin: "vn" | "world" }) | null> {
  const rows = await fetchRawSongs();
  const hit = rows.find((r) => r.id === id);
  return hit ? mapRow(hit, lang) : null;
}
