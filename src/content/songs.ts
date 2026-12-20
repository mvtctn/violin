/**
 * Kho 55+ bản nhạc & bài tập hòa tấu (dân gian & cổ điển thuộc phạm vi công cộng).
 * Chia mô-đun theo trình độ trong src/content/repertoire/ để dễ bổ sung thêm bài mới trong tương lai.
 * Mỗi ô nhịp: n = chuỗi "Nốt:phách", c = hợp âm (tự động sinh hòa âm 4 bè: Violin, Viola, Piano/Clavecin, Cello).
 */
import { BEGINNER_SONGS } from "./repertoire/beginner";
import { ELEMENTARY_SONGS } from "./repertoire/elementary";
import { INTERMEDIATE_SONGS } from "./repertoire/intermediate";
import { ADVANCED_SONGS } from "./repertoire/advanced";
import { MODERN_SONGS } from "./repertoire/modern";

export type Measure = { n: string; c: string };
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
};

export const SONGS: Song[] = [
  ...BEGINNER_SONGS,
  ...ELEMENTARY_SONGS,
  ...INTERMEDIATE_SONGS,
  ...MODERN_SONGS,
  ...ADVANCED_SONGS,
];

export const songById = (id: string) => SONGS.find((s) => s.id === id);
