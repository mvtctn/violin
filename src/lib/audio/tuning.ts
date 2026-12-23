/** Chuẩn La và thiết lập chấm, lưu trên máy và dùng chung cho mọi màn hình có micro. */
import type { GradeLevel } from "./grade";

const read = (k: string) => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* chế độ riêng tư: chỉ dùng cho lần này */
  }
};

export const A4_MIN = 430;
export const A4_MAX = 446;
let a4: number | null = null;
export function getA4(): number {
  if (a4 === null) {
    const v = Number(read("violit-a4"));
    a4 = v >= A4_MIN && v <= A4_MAX ? v : 440;
  }
  return a4;
}
export function setA4(v: number) {
  a4 = Math.max(A4_MIN, Math.min(A4_MAX, Math.round(v) || 440));
  write("violit-a4", String(a4));
}
/** Tần số quy về chuẩn 440, để các hàm nhạc lý phía sau không cần biết người học lên dây theo chuẩn nào. */
export const toConcert = (freq: number) => (freq * 440) / getA4();

export function getLevel(): GradeLevel {
  const v = read("violit-grade-level");
  return v === "medium" || v === "hard" ? v : "easy";
}
export const setLevel = (l: GradeLevel) => write("violit-grade-level", l);

/** Phần trễ của micro (giây), đã trừ độ trễ loa mà trình duyệt tự báo. Null = chưa đo. */
export function getMicDelay(): number | null {
  const raw = read("violit-mic-delay");
  const v = Number(raw);
  return raw !== null && Number.isFinite(v) && Math.abs(v) <= 0.6 ? v : null;
}
export const setMicDelay = (sec: number | null) => write("violit-mic-delay", sec === null ? null : sec.toFixed(4));
