/** Phần tính toán của bài thử kéo dây La: không đụng tới micro nên kiểm thử được. */

/** Lệch quá mức này (3 nửa cung) thì coi như đang kéo dây khác. */
export const NEAR_CENTS = 300;
export const IN_TUNE_CENTS = 10;
/** 50 ms một mẫu, cần khoảng 1,5 giây tiếng đàn. */
export const SAMPLES_NEEDED = 30;
const STEADY_CENTS = 12;

const OPEN_STRINGS = [
  { note: "G3", cents: -1400 },
  { note: "D4", cents: -700 },
  { note: "A4", cents: 0 },
  { note: "E5", cents: 700 },
] as const;

/** Độ lệch so với La 440 Hz. `anyOctave`: giọng hát được tính ở quãng tám gần nhất. */
export function centsFromA(freq: number, anyOctave = false): number {
  const c = 1200 * Math.log2(freq / 440);
  return anyOctave ? c - 1200 * Math.round(c / 1200) : c;
}

export function nearestOpenString(cents: number): string {
  return OPEN_STRINGS.reduce((a, b) => (Math.abs(b.cents - cents) < Math.abs(a.cents - cents) ? b : a)).note;
}

export type SoundCheck = { cents: number; inTune: boolean; steady: boolean };

/** Dùng trung vị để vài mẫu nhiễu lúc đặt vĩ không làm sai kết quả. */
export function summarize(samples: number[]): SoundCheck | null {
  if (!samples.length) return null;
  const mid = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    const h = s.length >> 1;
    return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
  };
  const m = mid(samples);
  const spread = mid(samples.map((x) => Math.abs(x - m)));
  const cents = Math.round(m) || 0;
  return { cents, inTune: Math.abs(cents) <= IN_TUNE_CENTS, steady: spread <= STEADY_CENTS };
}
