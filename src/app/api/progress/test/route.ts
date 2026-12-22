import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { PASS_RATIO, TESTS } from "@/content/tests";
import { award, getState, isTestUnlocked, streakBadges, touchPractice, vnToday } from "@/lib/progress";

export const dynamic = "force-dynamic";
const body = z.object({ levelId: z.string().max(10), answers: z.array(z.number().int().min(-1).max(9)).max(30) });

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { levelId, answers } = parsed.data;
  const qs = TESTS[levelId];
  if (!qs) return json({ error: "not_found" }, 404);
  const state = await getState(user.id, user.email, user.name);
  if (!isTestUnlocked(state, levelId)) return json({ error: "locked" }, 403);

  const correct = qs.map((q, i) => answers[i] === q.answer);
  const score = correct.filter(Boolean).length;
  const passed = score / qs.length >= PASS_RATIO;
  const db = sql();
  await db`INSERT INTO test_attempts (user_id, level_id, score, total, passed) VALUES (${user.id}, ${levelId}, ${score}, ${qs.length}, ${passed})`;
  await db`INSERT INTO practice_sessions (user_id, practice_date, minutes, kind, ref_id) VALUES (${user.id}, ${vnToday()}, 5, 'test', ${levelId})`;
  const firstPass = passed && !state.passedTests.has(levelId);
  const prof = await touchPractice(user.id, firstPass ? 150 : passed ? 20 : 5, 5);
  const ids = streakBadges(prof.streak, prof.total_minutes);
  if (passed) ids.push(`level-${levelId}`);
  if (score === qs.length) ids.push("perfect");
  const newBadges = await award(user.id, ids);
  return json({
    ok: true,
    score,
    total: qs.length,
    passed,
    review: qs.map((q, i) => ({ correct: correct[i], answer: q.answer })),
    newBadges,
  });
}
