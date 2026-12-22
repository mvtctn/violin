import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { getVapid } from "@/lib/app-secrets";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const subSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({
    p256dh: z.string().min(10).max(300),
    auth: z.string().min(6).max(120),
  }),
  lang: z.enum(["vi", "en"]).default("vi"),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const publicKey = (await getVapid())?.publicKey ?? null;
  const [row] = await sql()<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM push_subscriptions WHERE user_id = ${user.id}`;
  return json({ enabled: publicKey !== null, publicKey, subscribed: (row?.cnt ?? 0) > 0 });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = subSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { endpoint, keys, lang } = parsed.data;
  await sql()`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, lang)
    VALUES (${user.id}, ${endpoint}, ${keys.p256dh}, ${keys.auth}, ${lang})
    ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, lang = EXCLUDED.lang`;
  return json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const body = (await readJson(req)) as { endpoint?: string } | null;
  if (body?.endpoint) {
    await sql()`DELETE FROM push_subscriptions WHERE user_id = ${user.id} AND endpoint = ${body.endpoint}`;
  } else {
    await sql()`DELETE FROM push_subscriptions WHERE user_id = ${user.id}`;
  }
  return json({ ok: true });
}
