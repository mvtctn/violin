import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { invalidateMailConfigCache } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "services:read", { write: false });
  if (s instanceof Response) return s;
  const items = await sql()`SELECT id, kind, name, enabled, is_default, config, secret_ref, health_status, last_checked_at::text FROM service_providers ORDER BY kind, name`;
  return json({ items });
}

const patchSchema = z.object({
  id: z.string().uuid(),
  enabled: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export async function PATCH(req: Request) {
  const s = await requireAdminApi(req, "services:write", { write: true });
  if (s instanceof Response) return s;
  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [cur] = await db<{ id: string; kind: string; enabled: boolean; config: Record<string, unknown> }[]>`
    SELECT id, kind, enabled, config FROM service_providers WHERE id = ${parsed.data.id}`;
  if (!cur) return json({ error: "not_found" }, 404);
  if (cur.kind === "email" && parsed.data.enabled === true) {
    return json({ error: "use_email_wizard" }, 409);
  }

  if (parsed.data.isDefault) {
    await db`UPDATE service_providers SET is_default = false WHERE kind = ${cur.kind}`;
  }
  await db`
    UPDATE service_providers
    SET enabled = ${parsed.data.enabled ?? cur.enabled},
        is_default = COALESCE(${parsed.data.isDefault ?? null}, is_default),
        config = ${JSON.stringify(parsed.data.config ?? cur.config)}::jsonb,
        updated_at = now()
    WHERE id = ${parsed.data.id}`;

  if (cur.kind === "email") invalidateMailConfigCache();
  await writeAdminAudit(s.user.id, "service_updated", parsed.data.id, { kind: cur.kind, enabled: parsed.data.enabled ?? cur.enabled }, req);
  return json({ ok: true });
}
