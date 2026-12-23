import type { Song, SongInfo } from "@/content/songs";

/** Dân ca, bài tập và ca khúc vốn chỉ dài một đoạn: không phải trích từ tác phẩm lớn hơn. */
const SHORT_BY_NATURE =
  /^(Dân ca|Bài tập|Ca Huế|Cổ nhạc|Tài tử|Âm hưởng|Thánh ca|Traditional|Violit|Classical Pedagogical|P\. & M\. Hill|F\. X\. Gruber|J\. ?A\. ?P\. Schulz)/;
/** Từ ngưỡng này trở lên coi như bản đầy đủ. */
const FULL_PIECE_BARS = 48;
/** Tác phẩm ngắn đã chép trọn vẹn dù ít hơn ngần ấy ô nhịp. */
const COMPLETE = new Set([
  "minuet", "minuet-3-bach", "minuet-2-bach", "musette-d", "musette-bach", "bach-bouree", "bach-air", "air-on-g-string",
  "bist-du-bei-mir", "chopin-prelude-e", "traumerei", "brahms-waltz-a", "mozart-ave-verum", "gossec-gavotte", "gavotte-gossec",
  "vivaldi-winter", "apres-un-reve", "wohlfahrt-45-1", "wohlfahrt-45-2", "wohlfahrt-45-4",
  "soldiers-march", "schumann-melody", "happy-farmer", "old-french-song", "foreign-lands", "haydn-emperor-hymn", "home-sweet-home",
  "swanee-river", "hard-times", "marseillaise", "heidenroslein-werner", "an-die-musik", "caro-mio-ben", "songs-my-mother",
  "o-holy-night", "la-rejouissance", "bach-siciliano", "bach-arioso", "eccles-grave", "handel-sonata-a-4", "bach-cello-prelude",
  "bach-gigue-e", "bach-allemande-dm", "bach-giga-dm",
  "bach-adagio-gm", "bach-siciliana-bb", "bach-grave-am", "bach-adagio-c", "bach-largo-f",
]);
/** Trích đoạn dù dài hơn ngưỡng trên. */
const LONG_EXCERPTS = new Set(["bach-e-major-concerto", "bach-gavotte-rondeau"]);

/** Tác phẩm của một nhạc sĩ mà ta chỉ có vài ô nhịp. `composer` là tên tiếng Việt gốc trong cơ sở dữ liệu. */
export function isExcerpt(composer: string, bars: number): boolean {
  return bars < FULL_PIECE_BARS && !SHORT_BY_NATURE.test(composer);
}

/** Đánh dấu trích đoạn. Bài phát đúng số ô nhịp đã chép, không lặp thêm cho đủ thời lượng. */
export function withExcerptFlag<T extends Song>(s: T): T {
  return { ...s, excerpt: LONG_EXCERPTS.has(s.id) || (!COMPLETE.has(s.id) && isExcerpt(s.composer, s.measures.length)) };
}

type HasBars = Pick<Song, "measures"> | Pick<SongInfo, "bars">;
export const barCount = (s: HasBars) => ("bars" in s ? s.bars : s.measures.length);

/** Số ô nhịp để hiển thị. */
export function barsLabel(s: HasBars, en: boolean): string {
  return `${barCount(s)} ${en ? "bars" : "ô nhịp"}`;
}
