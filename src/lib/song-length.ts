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
  "bach-1002-allemanda", "bach-1002-double-1", "bach-1002-sarabande", "bach-1002-double-3", "bach-andante-c", "bach-sarabanda-dm",
  "bach-loure-e", "bach-menuet-1-e", "bach-menuet-2-e", "bach-bourree-e", "bach-cello-1-allemande", "bach-cello-1-courante",
  "bach-cello-1-sarabande", "bach-cello-1-menuet-1", "bach-cello-1-menuet-2", "bach-cello-1-gigue", "bach-cello-3-sarabande", "bach-cello-4-gigue",
  "bach-cello-6-gavotte-1", "bach-1017-siciliano", "bach-brandenburg-1-2", "baltzar-division", "corelli-christmas-2", "corelli-christmas-3",
  "corelli-christmas-4", "eccles-corrente", "eccles-adagio", "handel-sonata-a-1", "handel-sonata-f-2", "handel-sonata-f-3",
  "telemann-concerto-g-2", "telemann-4-violins-d-3", "telemann-4-violins-d-4", "telemann-4-violins-g-1", "telemann-4-violins-g-2", "telemann-4-violins-c-1",
  "telemann-canon-1-1", "telemann-canon-2-2", "vivaldi-op3-1-2", "vivaldi-op3-3-2", "vivaldi-autumn-2", "vivaldi-spring-2",
  "vivaldi-summer-2", "pachelbel-gigue", "dvorak-op75-1", "dvorak-op75-3", "gounod-ave-maria", "grieg-aase",
  "sitt-32-5", "haydn-hunt-3", "dvorak-cypresses-3",
]);
/** Trích đoạn dù dài hơn ngưỡng trên. */
const LONG_EXCERPTS = new Set([
  "bach-e-major-concerto", "bach-gavotte-rondeau",
  "beethoven-kreutzer-1", "beethoven-egmont", "beethoven-symphony-7-1", "beethoven-concerto-1", "dvorak-new-world-1",
  "tchaikovsky-concerto-1", "beethoven-op18-5-2", "schubert-rosamunde-3",
]);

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
