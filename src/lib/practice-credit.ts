/** Phần dư cho các hoạt động chồng nhau (vừa bấm giờ vừa lên dây, đánh dấu kỹ thuật...). */
export const GRACE_MINUTES = 15;

/**
 * Số phút được ghi nhận cho một buổi tập vừa kết thúc.
 * Tổng số phút không thể vượt thời gian thật đã trôi qua kể từ lúc bắt đầu mỗi buổi trước đó (24 giờ gần nhất).
 * `recent` sắp từ mới đến cũ, `at` là lúc buổi tập được ghi (tức lúc kết thúc), tính bằng mili giây.
 */
export function creditMinutes(recent: { at: number; minutes: number }[], now: number, minutes: number): number {
  let cap = minutes;
  let sum = 0;
  for (const s of recent) {
    sum += s.minutes;
    const elapsed = (now - s.at) / 60_000 + s.minutes;
    cap = Math.min(cap, Math.floor(elapsed + GRACE_MINUTES - sum));
  }
  return Math.max(0, cap);
}
