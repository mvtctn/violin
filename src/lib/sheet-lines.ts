import type { Ev } from "./music";

/** Chỗ cho khóa nhạc ở đầu khuông và khoảng trống ở cuối (đơn vị viewBox). */
export const STAFF_PAD = { left: 70, right: 20 };

/** Bề rộng dành cho một nốt: nốt dài chiếm nhiều chỗ hơn. */
export const evWidth = (ev: Ev) => 26 + Math.min(ev.beats, 4) * 16;

export type SheetLine = {
  events: Ev[];
  /** Phách và số thứ tự nốt (không tính dấu lặng) đứng đầu dòng. */
  beat: number;
  note: number;
  notes: number;
  /** Ô nhịp đầu dòng, tính từ 0. */
  bar: number;
  bars: number;
  last: boolean;
};

/** Ngắt bản nhạc thành nhiều dòng rộng `width`, chỉ ngắt ở vạch nhịp. */
export function sheetLines(events: Ev[], beatsPerBar: number, width: number): SheetLine[] {
  const room = width - STAFF_PAD.left - STAFF_PAD.right;
  const lines: SheetLine[] = [];
  let line: SheetLine = { events: [], beat: 0, note: 0, notes: 0, bar: 0, bars: 0, last: false };
  let used = 0;
  let beat = 0;
  let bar: Ev[] = [];
  const endBar = () => {
    const w = bar.reduce((sum, ev) => sum + evWidth(ev), 0);
    if (line.bars && used + w > room) {
      lines.push(line);
      const beats = line.events.reduce((sum, ev) => sum + ev.beats, 0);
      line = { events: [], beat: line.beat + beats, note: line.note + line.notes, notes: 0, bar: line.bar + line.bars, bars: 0, last: false };
      used = 0;
    }
    line.events.push(...bar);
    line.notes += bar.filter((ev) => ev.note).length;
    line.bars++;
    used += w;
    bar = [];
  };
  for (const ev of events) {
    bar.push(ev);
    beat += ev.beats;
    // Chùm ba cộng dồn có thể hụt một chút trước vạch nhịp
    const past = beat % beatsPerBar;
    if (Math.min(past, beatsPerBar - past) < 0.001) endBar();
  }
  if (bar.length) endBar();
  if (line.bars) lines.push({ ...line, last: true });
  return lines;
}

/** Dòng chứa phách này. */
export function lineAt(lines: SheetLine[], beat: number): number {
  let a = 0;
  let b = lines.length - 1;
  while (a < b) {
    const mid = (a + b + 1) >> 1;
    if (lines[mid].beat <= beat + 1e-6) a = mid;
    else b = mid - 1;
  }
  return a;
}
