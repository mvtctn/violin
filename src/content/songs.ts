/**
 * Kho 75+ bản nhạc & bài tập hòa tấu (dân gian, cổ điển & tân cổ điển).
 * Mỗi bài phát đúng số ô nhịp đã chép, không tự lặp lại cho dài thêm. Nguồn bản nhạc: THIRD_PARTY.md.
 */
import { BEGINNER_SONGS } from "./repertoire/beginner";
import { ELEMENTARY_SONGS } from "./repertoire/elementary";
import { INTERMEDIATE_SONGS } from "./repertoire/intermediate";
import { MODERN_SONGS } from "./repertoire/modern";
import { ADVANCED_SONGS } from "./repertoire/advanced";
import { ETUDE_SONGS } from "./repertoire/etudes";
import { CLASSICS_50_A } from "./repertoire/classics50a";
import { CLASSICS_50_B } from "./repertoire/classics50b";
import { withExcerptFlag } from "@/lib/song-length";

export type Measure = { n: string; c: string };
/** Nốt của bè đệm viết sẵn: s = phách tính từ đầu bài, d = số phách, m = MIDI, v = lực (1–127), h = tay piano. */
export type PartNote = { s: number; d: number; m: number; v?: number; h?: "L" | "R" };
export type Song = {
  id: string;
  title: string;
  composer: string;
  difficulty: "Cơ bản" | "Sơ cấp" | "Trung cấp" | "Nâng cao";
  bpm: number;
  beatsPerBar: number;
  piano: "block" | "arpeggio" | "waltz" | "alberti" | "harpsichord";
  cello: "root" | "root-fifth" | "sustain";
  description: string;
  measures: Measure[];
  /** Chỉ là một đoạn trích của tác phẩm. */
  excerpt?: boolean;
  /** Bè đệm viết sẵn (phòng phối khí). Không có thì bộ phát tự dựng từ hợp âm + kiểu đệm. */
  parts?: { viola: PartNote[]; piano: PartNote[]; cello: PartNote[] };
};

/** Bài trong danh sách: đủ để hiển thị và tìm kiếm, chưa có nốt nhạc. */
export type SongInfo = Omit<Song, "measures" | "parts"> & { bars: number };

export const SONGS: Song[] = [
  ...BEGINNER_SONGS,
  ...ELEMENTARY_SONGS,
  ...INTERMEDIATE_SONGS,
  ...MODERN_SONGS,
  ...ETUDE_SONGS,
  ...ADVANCED_SONGS,
  ...CLASSICS_50_A,
  ...CLASSICS_50_B,
].map(withExcerptFlag);

export const songById = (id: string) => SONGS.find((s) => s.id === id);
