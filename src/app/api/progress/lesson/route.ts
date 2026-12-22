import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { lessonById } from "@/content/curriculum";
import { award, getState, isLessonUnlocked, streakBadges, touchPractice, vnToday } from "@/lib/progress";

export const dynamic = "force-dynamic";
const body = z.object({ lessonId: z.string().max(40), score: z.number().int().min(0).max(100) });
const PASS = 60;

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { lessonId, score } = parsed.data;
  const lesson = lessonById(lessonId);
  if (!lesson) return json({ error: "not_found" }, 404);

  const state = await getState(user.id, user.email, user.name);
  if (!isLessonUnlocked(state, lessonId)) return json({ error: "locked" }, 403);

  const db = sql();
  const passed = score >= PASS;
  const first = passed && !state.completed.has(lessonId);
  await db`
    INSERT INTO lesson_progress (user_id, lesson_id, status, best_score, attempts, completed_at)
    VALUES (${user.id}, ${lessonId}, ${passed ? "completed" : "in_progress"}, ${score}, 1, ${passed ? new Date() : null})
    ON CONFLICT (user_id, lesson_id) DO UPDATE SET
      attempts = lesson_progress.attempts + 1,
      best_score = GREATEST(lesson_progress.best_score, EXCLUDED.best_score),
      status = CASE WHEN lesson_progress.status = 'completed' OR EXCLUDED.status = 'completed' THEN 'completed' ELSE 'in_progress' END,
      completed_at = COALESCE(lesson_progress.completed_at, EXCLUDED.completed_at),
      updated_at = now()`;

  const xp = passed ? (first ? 50 + Math.round(score / 4) : 10) : 5;
  const minutes = Math.max(1, Math.round(lesson.minutes / 2));
  await db`INSERT INTO practice_sessions (user_id, practice_date, minutes, kind, ref_id) VALUES (${user.id}, ${vnToday()}, ${minutes}, 'lesson', ${lessonId})`;
  const prof = await touchPractice(user.id, xp, minutes);

  const ids = streakBadges(prof.streak, prof.total_minutes);
  if (passed) ids.push("first-lesson");
  if (passed && lesson.exercise.type === "play-along") ids.push("ensemble");
  const newBadges = await award(user.id, ids);
  return json({ ok: true, passed, xp, totalXp: prof.xp, streak: prof.streak, newBadges });
}
