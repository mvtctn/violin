import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { lessonById } from "@/content/curriculum";
import { award, getState, isLessonUnlocked, streakBadges, touchPractice, vnToday } from "@/lib/progress";

export const dynamic = "force-dynamic";
const body = z.object({
  lessonId: z.string().max(40),
  score: z.number().int().min(0).max(100),
  /** Người học tự đánh giá, không có máy chấm. */
  self: z.boolean().optional(),
  answers: z.array(z.number().int().min(0).max(9)).max(30).optional(),
  recordingId: z.string().uuid().optional(),
});
const PASS = 60;
const XP_PRACTISED = 20;
const MIN_RECORDING_MS = 3000;

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { lessonId, answers, recordingId } = parsed.data;
  let { score } = parsed.data;
  const lesson = lessonById(lessonId);
  if (!lesson) return json({ error: "not_found" }, 404);

  const state = await getState(user.id, user.email, user.name);
  if (!isLessonUnlocked(state, lessonId)) return json({ error: "locked" }, 403);

  const db = sql();
  const ex = lesson.exercise;
  // "Đã đạt" cần máy chấm; tự đánh giá và bài thu âm chỉ tính là "đã tập": vẫn mở bài sau nhưng không có điểm
  const self = Boolean(parsed.data.self) || ex.type === "record";
  if (ex.type === "quiz") {
    if (self || answers?.length !== ex.questions.length) return json({ error: "bad_request" }, 400);
    score = Math.round((ex.questions.filter((q, i) => q.answer === answers[i]).length / ex.questions.length) * 100);
  } else if (ex.type === "record") {
    const [rec] = recordingId
      ? await db<{ duration_ms: number }[]>`SELECT duration_ms FROM recordings WHERE id = ${recordingId} AND user_id = ${user.id} AND lesson_id = ${lessonId}`
      : [];
    if (!rec) return json({ error: "recording_required" }, 400);
    if (rec.duration_ms < MIN_RECORDING_MS) return json({ error: "recording_too_short" }, 400);
    score = 100;
  }
  const passed = score >= PASS;
  const minutes = Math.max(1, Math.round(lesson.minutes / 2));

  const res = await db.begin(async (tx) => {
    // Khóa hồ sơ để gửi trùng cùng lúc không cộng điểm hai lần
    await tx`SELECT 1 FROM profiles WHERE user_id = ${user.id} FOR UPDATE`;
    const [prev] = await tx<{ status: string; self_reported: boolean }[]>`
      SELECT status, self_reported FROM lesson_progress WHERE user_id = ${user.id} AND lesson_id = ${lessonId}`;
    const [today] = await tx<{ n: number }[]>`
      SELECT count(*)::int AS n FROM practice_sessions
      WHERE user_id = ${user.id} AND kind = 'lesson' AND ref_id = ${lessonId} AND practice_date = ${vnToday()}`;
    const done = prev?.status === "completed";
    await tx`
      INSERT INTO lesson_progress (user_id, lesson_id, status, best_score, attempts, completed_at, self_reported)
      VALUES (${user.id}, ${lessonId}, ${passed ? "completed" : "in_progress"}, ${self ? 0 : score}, 1, ${passed ? new Date() : null}, ${self && passed})
      ON CONFLICT (user_id, lesson_id) DO UPDATE SET
        attempts = lesson_progress.attempts + 1,
        best_score = GREATEST(lesson_progress.best_score, EXCLUDED.best_score),
        status = CASE WHEN lesson_progress.status = 'completed' OR EXCLUDED.status = 'completed' THEN 'completed' ELSE 'in_progress' END,
        self_reported = CASE
          WHEN lesson_progress.status = 'completed' AND EXCLUDED.status = 'completed' THEN lesson_progress.self_reported AND EXCLUDED.self_reported
          WHEN lesson_progress.status = 'completed' THEN lesson_progress.self_reported
          ELSE EXCLUDED.self_reported END,
        completed_at = COALESCE(lesson_progress.completed_at, EXCLUDED.completed_at),
        updated_at = now()`;

    const full = 50 + Math.round(score / 4);
    let xp = today.n > 0 ? 0 : passed ? 10 : 5; // làm lại trong ngày không cộng thêm
    if (passed && !done) xp = self ? XP_PRACTISED : full;
    else if (passed && !self && prev?.self_reported) xp = full - XP_PRACTISED; // từ "đã tập" lên "đã đạt"
    const credited = today.n > 0 ? 0 : minutes;
    if (credited) {
      await tx`INSERT INTO practice_sessions (user_id, practice_date, minutes, kind, ref_id) VALUES (${user.id}, ${vnToday()}, ${credited}, 'lesson', ${lessonId})`;
    }
    return { xp, credited };
  });
  const prof = await touchPractice(user.id, res.xp, res.credited);

  const ids = streakBadges(prof.streak, prof.total_minutes);
  if (passed) ids.push("first-lesson");
  if (passed && ex.type === "play-along") ids.push("ensemble");
  const newBadges = await award(user.id, ids);
  return json({ ok: true, passed, score, self, xp: res.xp, totalXp: prof.xp, streak: prof.streak, newBadges });
}
