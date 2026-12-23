/** Kết quả học thử, giữ trên máy của khách cho tới khi họ đăng ký. */

const STORE = "violit_trial";
const MAX_AGE_MS = 14 * 86_400_000;

export type TrialResult = { lessonId: string; answers: number[]; at: number };

export function parseTrial(raw: string | null, now = Date.now()): TrialResult | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<TrialResult> | null;
    if (!v || typeof v.lessonId !== "string" || typeof v.at !== "number" || !Array.isArray(v.answers)) return null;
    if (!v.answers.every((n) => Number.isInteger(n) && n >= 0 && n <= 9)) return null;
    if (now - v.at > MAX_AGE_MS || v.at > now + 60_000) return null;
    return { lessonId: v.lessonId, answers: v.answers, at: v.at };
  } catch {
    return null;
  }
}

export function saveTrial(r: TrialResult): boolean {
  try {
    localStorage.setItem(STORE, JSON.stringify(r));
    return true;
  } catch {
    return false;
  }
}

/** Lấy ra và xóa luôn, để hai tab không gửi trùng. */
export function takeTrial(): TrialResult | null {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) localStorage.removeItem(STORE);
    return parseTrial(raw);
  } catch {
    return null;
  }
}
