/** Kiểu dữ liệu dùng chung (client + server) của phòng phối khí. */
export type Meter = 2 | 3 | 4;

/** Nốt giai điệu: s = phách bắt đầu, d = trường độ (phách), bội số của 0,25; m = MIDI. */
export type MelodyNote = { s: number; d: number; m: number };

export type MusicKey = { tonic: number; mode: "major" | "minor" };

export const STYLES = ["ballad", "waltz", "classical", "baroque", "folk"] as const;
export type ArrangeStyle = (typeof STYLES)[number];

/** Toàn bộ thông tin cần để dựng lại bản phối: chỉ lưu nốt và lựa chọn, không lưu âm thanh. */
export type ArrangeDoc = {
  v: 1;
  notes: MelodyNote[];
  bpm: number;
  beatsPerBar: Meter;
  key: MusicKey;
  style: ArrangeStyle;
  intro: boolean;
  repeat: boolean;
  /** Hợp âm người dùng tự chọn, theo số thứ tự ô nhịp của giai điệu (từ 0). */
  chords: Record<string, string>;
};

export const MAX_NOTES = 600;
export const MAX_BARS = 128;
/** Tầm violin dùng cho bản phối: G3 – E6 (thế bấm app có hiển thị). */
export const VIOLIN_LOW = 55;
export const VIOLIN_HIGH = 88;
