import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { getLimits } from "@/lib/flags";

export const dynamic = "force-dynamic";

const MAX_BYTES = 1048576; // 1 MB

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  xmlData: z.string().min(20).max(MAX_BYTES),
  rightsConfirmed: z.literal(true),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const url = new URL(req.url);
  const rawId = url.searchParams.get("id");
  if (rawId !== null) {
    const check = z.string().uuid().safeParse(rawId);
    if (!check.success) return json({ error: "bad_request" }, 400);
    const [row] = await sql()`SELECT id, title, xml_data, size_bytes, created_at FROM user_scores WHERE id = ${check.data} AND user_id = ${user.id}`;
    if (!row) return json({ error: "not_found" }, 404);
    return json({ item: row });
  }
  const rows = await sql()`
    SELECT id, title, size_bytes, created_at
    FROM user_scores
    WHERE user_id = ${user.id}
    ORDER BY created_at DESC LIMIT 200`;
  return json({ items: rows });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = createSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [{ cnt }] = await db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM user_scores WHERE user_id = ${user.id}`;
  const { maxMusicXmlFiles } = await getLimits();
  if (cnt >= maxMusicXmlFiles) return json({ error: "limit_reached", max: maxMusicXmlFiles }, 400);

  const bytes = Buffer.byteLength(parsed.data.xmlData, "utf8");
  if (bytes > MAX_BYTES) return json({ error: "too_large" }, 400);

  const [row] = await db<{ id: string }[]>`
    INSERT INTO user_scores (user_id, title, xml_data, size_bytes, rights_confirmed)
    VALUES (${user.id}, ${parsed.data.title}, ${parsed.data.xmlData}, ${bytes}, true)
    RETURNING id`;
  return json({ ok: true, id: row?.id });
}

export async function DELETE(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = z.object({ id: z.string().uuid() }).safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  await sql()`DELETE FROM user_scores WHERE id = ${parsed.data.id} AND user_id = ${user.id}`;
  return json({ ok: true });
}
