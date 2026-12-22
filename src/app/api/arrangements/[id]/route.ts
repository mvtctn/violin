import { guard, json } from "@/lib/api";
import { arrangementPatchSchema } from "@/lib/arrange/schema";
import { sql } from "@/lib/db";
import { readBodyLimited } from "@/lib/read-body-limited";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 128 * 1024;

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);
  const buf = await readBodyLimited(req, MAX_BODY);
  if (!buf) return json({ error: "too_large" }, 413);
  let raw: unknown = null;
  try {
    raw = JSON.parse(buf.toString("utf8"));
  } catch {
    /* trả bad_request bên dưới */
  }
  const body = arrangementPatchSchema.safeParse(raw);
  if (!body.success) return json({ error: "bad_request" }, 400);
  const doc = body.data.doc ? JSON.stringify(body.data.doc) : null;
  const rows = await sql()<{ id: string }[]>`
    UPDATE arrangements
    SET title = COALESCE(${body.data.title ?? null}::text, title), doc = COALESCE(${doc}::text::jsonb, doc), updated_at = now()
    WHERE id = ${id} AND user_id = ${user.id}
    RETURNING id`;
  return rows.length ? json({ ok: true, id }) : json({ error: "not_found" }, 404);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return json({ error: "not_found" }, 404);
  const rows = await sql()<{ id: string }[]>`DELETE FROM arrangements WHERE id = ${id} AND user_id = ${user.id} RETURNING id`;
  return rows.length ? json({ ok: true }) : json({ error: "not_found" }, 404);
}
