import { publicTest } from "@/content/tests";
import { getLang } from "@/i18n/server";
import { guard, json } from "@/lib/api";
import { getState, isTestUnlocked } from "@/lib/progress";

export const dynamic = "force-dynamic";

/** Câu hỏi của bài kiểm tra cuối cấp, không kèm đáp án. */
export async function GET(req: Request, { params }: { params: Promise<{ levelId: string }> }) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const { levelId } = await params;
  const questions = publicTest(levelId, await getLang());
  if (!questions) return json({ error: "not_found" }, 404);
  if (!isTestUnlocked(await getState(user.id, user.email, user.name), levelId)) return json({ error: "locked" }, 403);
  return json({ questions });
}
