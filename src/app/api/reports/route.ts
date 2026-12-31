import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { checkRateLimit, recordRateLimit } from "@/lib/class-auth";
import { cleanText } from "@/lib/invite";

export const dynamic = "force-dynamic";

const reportSchema = z.object({
  targetType: z.enum(["recital", "comment", "profile", "class"]),
  targetId: z.string().min(1).max(120),
  reason: z.string().trim().min(5).max(400),
});

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = reportSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  if (!(await checkRateLimit(user.id, "report", 20, 60))) return json({ error: "rate_limited" }, 429);
  await recordRateLimit(user.id, "report");

  // Chép kèm lời bình luận và mã người viết, để người duyệt xử lý được cả khi bình luận đã bị xóa
  let reason = cleanText(parsed.data.reason, 400);
  if (parsed.data.targetType === "comment") {
    const [c] = await sql()<{ body: string; author_id: string }[]>`
      SELECT body, author_id FROM ensemble_comments WHERE id::text = ${parsed.data.targetId}
      UNION ALL SELECT body, author_id FROM comments WHERE id::text = ${parsed.data.targetId} LIMIT 1`;
    if (!c) return json({ error: "not_found" }, 404);
    reason += ` | ${c.author_id}: ${c.body.slice(0, 500)}`;
  }

  const [row] = await sql()<{ id: string }[]>`
    INSERT INTO content_reports (reporter_id, target_type, target_id, reason)
    VALUES (${user.id}, ${parsed.data.targetType}, ${cleanText(parsed.data.targetId, 120)}, ${reason})
    RETURNING id`;
  return json({ ok: true, id: row.id });
}
