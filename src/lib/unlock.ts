import { ALL_LESSONS, LEVELS } from "@/content/curriculum";
import type { LearnerState } from "./progress";

/** Luật mở bài và ngày tập, dùng chung cho máy chủ và ứng dụng điện thoại. */

/** Ngày hiện tại theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function vnToday(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);
}

/** Bài học mở khi: là bài đầu tiên, hoặc bài trước đã xong; bài đầu cấp N>1 cần đậu bài kiểm tra cấp N-1. */
export function isLessonUnlocked(state: Pick<LearnerState, "completed" | "passedTests">, lessonId: string): boolean {
  const idx = ALL_LESSONS.findIndex((l) => l.id === lessonId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  const cur = ALL_LESSONS[idx];
  const prev = ALL_LESSONS[idx - 1];
  if (prev.levelId !== cur.levelId) return state.passedTests.has(prev.levelId);
  return state.completed.has(prev.id);
}

export function isTestUnlocked(state: Pick<LearnerState, "completed">, levelId: string): boolean {
  const lvl = LEVELS.find((l) => l.id === levelId);
  return !!lvl && lvl.lessons.every((l) => state.completed.has(l.id));
}

export function nextLesson(state: Pick<LearnerState, "completed" | "passedTests">) {
  for (const l of ALL_LESSONS) {
    if (!state.completed.has(l.id)) return isLessonUnlocked(state, l.id) ? { kind: "lesson" as const, lesson: l } : null;
    const lvl = LEVELS.find((x) => x.id === l.levelId)!;
    const last = lvl.lessons[lvl.lessons.length - 1];
    if (l.id === last.id && !state.passedTests.has(lvl.id)) return { kind: "test" as const, level: lvl };
  }
  return null;
}
