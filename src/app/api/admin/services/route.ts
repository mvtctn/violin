import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "services:read", { write: false });
  if (s instanceof Response) return s;
  const items = await sql()`SELECT id, kind, name, enabled, is_default, config, secret_ref, health_status, last_checked_at::text FROM service_providers ORDER BY kind, name`;
  return json({ items });
}

const ALLOWED_CONFIG_KEYS: Record<string, Set<string>> = {
  ai: new Set(["model", "maxTokens", "dailyLimit", "temperature", "providerUrl"]),
  push: new Set(["subject", "vapidPublicKey"]),
  payment: new Set(["mode", "currency", "webhookPath", "accountLabel"]),
  storage: new Set(["region", "bucket", "publicBaseUrl", "maxFileBytes"]),
  analytics: new Set(["siteId", "scriptUrl", "sampleRate"]),
  turn: new Set(["urls", "username", "ttlSeconds"]),
};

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
  const [cur] = await db<{ id: string; kind: string; enabled: boolean; is_default: boolean; config: Record<string, unknown> }[]>`
    SELECT id, kind, enabled, is_default, config FROM service_providers WHERE id = ${parsed.data.id}`;
  if (!cur) return json({ error: "not_found" }, 404);

  // Email config (Resend) is strictly owner-only via /admin/services/email wizard.
  if (cur.kind === "email") {
    return json({ error: "use_email_wizard" }, 409);
  }

  // Changing default provider or enabling payment requires owner + fresh session (< 15 min).
  const needsOwnerFresh =
    (parsed.data.isDefault !== undefined && parsed.data.isDefault !== cur.is_default) ||
    (cur.kind === "payment" && parsed.data.enabled === true && !cur.enabled);
  if (needsOwnerFresh) {
    if (s.role !== "owner") return json({ error: "not_found" }, 404);
    const freshCheck = await requireAdminApi(req, "secrets:manage", { write: true, fresh: true });
    if (freshCheck instanceof Response) return freshCheck;
  }

  let nextConfig = cur.config ?? {};
  if (parsed.data.config) {
    const allowed = ALLOWED_CONFIG_KEYS[cur.kind];
    if (!allowed) return json({ error: "config_not_editable" }, 400);
    const filtered: Record<string, unknown> = { ...nextConfig };
    for (const [k, v] of Object.entries(parsed.data.config)) {
      if (!allowed.has(k)) return json({ error: "invalid_config_key", key: k }, 400);
      filtered[k] = v;
    }
    nextConfig = filtered;
  }

  if (parsed.data.isDefault) {
    await db`UPDATE service_providers SET is_default = false WHERE kind = ${cur.kind}`;
  }
  await db`
    UPDATE service_providers
    SET enabled = ${parsed.data.enabled ?? cur.enabled},
        is_default = COALESCE(${parsed.data.isDefault ?? null}, is_default),
        config = ${JSON.stringify(nextConfig)}::text::jsonb,
        updated_at = now()
    WHERE id = ${parsed.data.id}`;

  await writeAdminAudit(s.user.id, "service_updated", parsed.data.id, { kind: cur.kind, enabled: parsed.data.enabled ?? cur.enabled, isDefault: parsed.data.isDefault ?? cur.is_default }, req);
  return json({ ok: true });
}
