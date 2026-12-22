import type { Measure, Song } from "@/content/songs";

/** Thời lượng luyện tập tối thiểu của một bài (~2 phút 15 giây). */
const PRACTICE_SEC = 135;

/** Lặp lại đoạn nhạc cho đủ thời lượng luyện tập. `sourceBars` giữ số ô nhịp thật trước khi lặp. */
export function withPracticeLength<T extends Song>(s: T): T {
  const sourceBars = s.measures.length;
  const excerpt = isExcerpt(s.composer, sourceBars);
  const barSec = (s.beatsPerBar * 60) / s.bpm;
  const targetBars = Math.max(sourceBars, Math.ceil(PRACTICE_SEC / barSec));
  if (!sourceBars || sourceBars >= targetBars) return { ...s, sourceBars, excerpt };
  const body = sourceBars > 1 ? s.measures.slice(0, -1) : s.measures;
  const out: Measure[] = [];
  while (out.length + 1 < targetBars) out.push(...body);
  out.push(s.measures[sourceBars - 1]);
  return { ...s, measures: out, sourceBars, excerpt };
}

/** Dân ca, bài tập và ca khúc vốn chỉ dài một đoạn: không phải trích từ tác phẩm lớn hơn. */
const SHORT_BY_NATURE =
  /^(Dân ca|Bài tập|Ca Huế|Cổ nhạc|Tài tử|Âm hưởng|Thánh ca|Traditional|Violit|Classical Pedagogical|P\. & M\. Hill|F\. X\. Gruber|J\. ?A\. ?P\. Schulz)/;
/** Từ ngưỡng này trở lên coi như bản đầy đủ. */
const FULL_PIECE_BARS = 48;

/** Tác phẩm của một nhạc sĩ mà ta chỉ có vài ô nhịp. `composer` là tên tiếng Việt gốc trong cơ sở dữ liệu. */
export function isExcerpt(composer: string, sourceBars: number): boolean {
  return sourceBars < FULL_PIECE_BARS && !SHORT_BY_NATURE.test(composer);
}

/** Số ô nhịp để hiển thị: số ô thật, kèm ghi chú khi bài được lặp lại. */
export function barsLabel(s: Pick<Song, "measures" | "sourceBars">, en: boolean): string {
  const bars = s.sourceBars ?? s.measures.length;
  if (bars >= s.measures.length) return `${bars} ${en ? "bars" : "ô nhịp"}`;
  return en ? `${bars} bars, looped for practice` : `${bars} ô nhịp, lặp lại để luyện`;
}
