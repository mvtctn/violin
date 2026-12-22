export type NoteStat = { match: number; octave: number; total: number; skipped: boolean };
export const emptyStat = (skipped = false): NoteStat => ({ match: 0, octave: 0, total: 0, skipped });

/**
 * Tua giữa chừng: nốt bị nhảy qua (hoặc bị cắt ngang) không tính điểm,
 * nốt từ vị trí mới trở đi được chấm lại từ đầu, nốt đã chơi trước đó giữ nguyên.
 */
export function statsAfterSeek(stats: NoteStat[], notes: { t: number; dur: number }[], from: number, to: number): NoteStat[] {
  return stats.map((s, i) => {
    const n = notes[i];
    if (n.t >= to - 0.02) return emptyStat();
    return n.t + n.dur > Math.min(from, to) + 1e-6 ? { ...s, skipped: true } : s;
  });
}
