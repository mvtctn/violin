/**
 * Mẫu violin, viola, cello thu sẵn vào tiếng rất chậm: 90–330 ms mới nghe rõ, trong khi piano chỉ khoảng 10 ms.
 * Phát nguyên mẫu thì giai điệu luôn trễ sau con trỏ và bè đệm, nên cắt phần đầu đó khi nạp mẫu.
 */

/** Độ dài một khung đo độ to (giây). */
const FRAME = 0.005;
/** Đo độ to trong khoảng đầu mẫu. */
const LOOK = 0.6;
/** Tiếng coi như đã vào khi to bằng nửa mức lớn nhất. */
const HEARD = 0.5;
/** Mức coi là khoảng lặng trước tiếng. */
const SILENT = 0.02;
/** Tiếng to dần trong khoảng này sau khi cắt: không có tiếng tách, và vẫn ra tiếng vĩ bắt dây. */
export const FADE = 0.02;

/** Không cắt quá mức này, để mẫu lạ không mất hẳn phần đầu. */
const MAX_CUT = 0.45;

/** Lúc bắt đầu có tiếng và lúc nghe rõ (giây) trong phần đầu mẫu; null nếu mẫu câm. */
function onset(data: Float32Array, rate: number): { sound: number; heard: number } | null {
  const w = Math.max(1, Math.round(rate * FRAME));
  const rms: number[] = [];
  for (let i = 0; i + w <= Math.min(data.length, rate * LOOK); i += w) {
    let sum = 0;
    for (let j = i; j < i + w; j++) sum += data[j] * data[j];
    rms.push(Math.sqrt(sum / w));
  }
  const peak = Math.max(0, ...rms);
  if (peak <= 0) return null;
  return { sound: rms.findIndex((v) => v > peak * SILENT) * FRAME, heard: rms.findIndex((v) => v >= peak * HEARD) * FRAME };
}

/**
 * Giây cần bỏ ở đầu mẫu để nốt nghe rõ đúng lúc được phát.
 * Cắt một lần chưa chắc đủ: đoạn to dần có thể nuốt cú nảy đầu, hoặc tiếng còn to thêm sau đó, nên đo lại rồi cắt tiếp.
 */
export function attackCut(data: Float32Array, rate: number): number {
  const first = onset(data, rate);
  if (!first) return 0;
  let cut = Math.max(first.sound, first.heard - FADE);
  while (cut > 0 && cut < MAX_CUT) {
    const left = onset(trimmed(data, rate, cut), rate);
    if (!left || left.heard <= FADE + FRAME) break;
    cut += left.heard - FADE;
  }
  return Math.min(cut, MAX_CUT);
}

/** Bản sao đã bỏ `cut` giây đầu và to dần trong `FADE`. Đoạn to dần không dài hơn phần cắt, để piano còn nguyên tiếng búa. */
export function trimmed(data: Float32Array, rate: number, cut: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(data.subarray(Math.round(cut * rate)));
  const n = Math.min(out.length, Math.round(Math.min(FADE, cut) * rate));
  for (let i = 0; i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / n);
  return out;
}
