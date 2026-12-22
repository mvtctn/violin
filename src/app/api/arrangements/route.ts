import { guard, json } from "@/lib/api";
import { arrangementSchema } from "@/lib/arrange/schema";
import { listArrangements, MAX_ARRANGEMENTS } from "@/lib/arrange/store";
import { sql } from "@/lib/db";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { readBodyLimited } from "@/lib/read-body-limited";

export const dynamic = "force-dynamic";
const MAX_BODY = 128 * 1024;

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  return json({ items: await listArrangements(user.id) });
}

/** Lưu bản phối: chỉ nhận nốt nhạc và lựa chọn phối, không nhận âm thanh. */
export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const rl = checkRateLimit(`arrange:${user.id}`, 20, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);
  const buf = await readBodyLimited(req, MAX_BODY);
  if (!buf) return json({ error: "too_large" }, 413);
  let raw: unknown = null;
  try {
    raw = JSON.parse(buf.toString("utf8"));
  } catch {
    /* trả bad_request bên dưới */
  }
  const body = arrangementSchema.safeParse(raw);
  if (!body.success) return json({ error: "bad_request" }, 400);
  // Đếm và ghi trong một câu lệnh để hai lần bấm lưu gần nhau không vượt hạn mức quá đáng kể
  const rows = await sql()<{ id: string }[]>`
    INSERT INTO arrangements (user_id, title, doc)
    SELECT ${user.id}, ${body.data.title}, ${JSON.stringify(body.data.doc)}::text::jsonb
    WHERE (SELECT count(*) FROM arrangements WHERE user_id = ${user.id}) < ${MAX_ARRANGEMENTS}
    RETURNING id`;
  if (!rows.length) return json({ error: "quota" }, 409);
  return json({ ok: true, id: rows[0].id });
}
