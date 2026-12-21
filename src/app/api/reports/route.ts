import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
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

  const [row] = await sql()<{ id: string }[]>`
    INSERT INTO content_reports (reporter_id, target_type, target_id, reason)
    VALUES (${user.id}, ${parsed.data.targetType}, ${cleanText(parsed.data.targetId, 120)}, ${cleanText(parsed.data.reason, 400)})
    RETURNING id`;
  return json({ ok: true, id: row.id });
}
