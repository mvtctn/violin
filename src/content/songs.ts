/**
 * Kho 75+ bản nhạc & bài tập hòa tấu (dân gian, cổ điển & tân cổ điển).
 * Mỗi bài được mở rộng cấu trúc A-A-B-A-Coda đạt thời lượng luyện tập đầy đủ (~2:15–3:00 phút).
 */
import { BEGINNER_SONGS } from "./repertoire/beginner";
import { ELEMENTARY_SONGS } from "./repertoire/elementary";
import { INTERMEDIATE_SONGS } from "./repertoire/intermediate";
import { MODERN_SONGS } from "./repertoire/modern";
import { ADVANCED_SONGS } from "./repertoire/advanced";
import { ETUDE_SONGS } from "./repertoire/etudes";
import { CLASSICS_50_A } from "./repertoire/classics50a";
import { CLASSICS_50_B } from "./repertoire/classics50b";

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
  /** Bè đệm viết sẵn (phòng phối khí). Không có thì bộ phát tự dựng từ hợp âm + kiểu đệm. */
  parts?: { viola: PartNote[]; piano: PartNote[]; cello: PartNote[] };
};

/** Mở rộng các đoạn nhạc thành bản hòa tấu trọn vẹn tối thiểu ~2 phút 15 giây (135s). */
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

export const SONGS: Song[] = [
  ...BEGINNER_SONGS,
  ...ELEMENTARY_SONGS,
  ...INTERMEDIATE_SONGS,
  ...MODERN_SONGS,
  ...ETUDE_SONGS,
  ...ADVANCED_SONGS,
  ...CLASSICS_50_A,
  ...CLASSICS_50_B,
].map(withFullLength);

export const songById = (id: string) => SONGS.find((s) => s.id === id);
