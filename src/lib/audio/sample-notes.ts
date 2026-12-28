/** Chọn mẫu đàn cần giải mã. Mỗi nốt giải mã chiếm hơn 1 MB nên không mở cả bộ 88 nốt của mọi nhạc cụ. */

/** Nốt có mẫu gần nhất với `midi`; bằng nhau thì lấy nốt thấp hơn. */
export function nearestNote(available: readonly number[], midi: number): number | null {
  let best: number | null = null;
  for (const a of available) if (best === null || Math.abs(a - midi) < Math.abs(best - midi)) best = a;
  return best;
}

/** Các mẫu cần có để chơi `midis`, mỗi mẫu một lần, xếp từ thấp lên cao. */
export function samplesFor(available: readonly number[], midis: Iterable<number>): number[] {
  const out = new Set<number>();
  for (const m of new Set(midis)) {
    const n = nearestNote(available, m);
    if (n !== null) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * Mẫu giữ lại khi nạp thêm. Trong hạn mức thì giữ hết để đổi bài không phải giải mã lại;
 * quá hạn mức thì chỉ giữ những nốt đang cần.
 */
export function keepNotes(have: readonly number[], need: readonly number[], limit: number): number[] {
  const all = new Set([...have, ...need]);
  return all.size <= limit ? [...all] : [...new Set(need)];
}
