import { z } from "zod";
import { getCurrentUser, isSameOrigin } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;
const renameSchema = z.object({ title: z.string().trim().min(1).max(80) });

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  if (!UUID.test(id)) return new Response("not found", { status: 404 });
  const rows = await sql()<{ mime: string; data: Buffer }[]>`SELECT mime, data FROM recordings WHERE id = ${id} AND user_id = ${user.id}`;
  if (!rows.length) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(rows[0].data), {
    headers: { "Content-Type": rows[0].mime, "Cache-Control": "private, max-age=3600" },
  });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isSameOrigin(req.headers)) return new Response("forbidden", { status: 403 });
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!UUID.test(id)) return Response.json({ error: "not_found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const parsed = renameSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const updated = await sql()<{ id: string }[]>`
    UPDATE recordings SET title = ${parsed.data.title}
    WHERE id = ${id} AND user_id = ${user.id}
    RETURNING id`;
  if (!updated.length) return Response.json({ error: "not_found" }, { status: 404 });
  return Response.json({ ok: true, title: parsed.data.title });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isSameOrigin(req.headers)) return new Response("forbidden", { status: 403 });
  const user = await getCurrentUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  if (!UUID.test(id)) return new Response("not found", { status: 404 });
  await sql()`DELETE FROM recordings WHERE id = ${id} AND user_id = ${user.id}`;
  return Response.json({ ok: true });
}
