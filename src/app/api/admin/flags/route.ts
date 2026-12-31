import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { DEFAULT_FLAGS, DEFAULT_LIMITS, FLAG_KEYS, invalidateSettingsCache, isClosed } from "@/lib/flags";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "flags:read", { write: false });
  if (s instanceof Response) return s;

  const rows = await sql()<{ key: string; value: unknown }[]>`SELECT key, value FROM app_settings`;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const flags = Object.fromEntries(FLAG_KEYS.filter((k) => !isClosed(k)).map((k) => [k, map.get(`flag:${k}`) ?? DEFAULT_FLAGS[k]]));
  const limits = { ...DEFAULT_LIMITS, ...((map.get("limits") as object | undefined) ?? {}) };
  const maintenance = map.get("maintenance") ?? { enabled: false, until: null, messageVi: "", messageEn: "" };
  const premiumEnforced = Boolean((map.get("premium_enforced") as { enabled?: boolean } | undefined)?.enabled);
  const uiStyle = (map.get("ui_style") as { preset?: string } | undefined)?.preset === "violet" ? "violet" : "classic";

  return json({ flags, limits, maintenance, premiumEnforced, uiStyle });
}

const postSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("flag"),
    key: z.enum(FLAG_KEYS),
    enabled: z.boolean(),
    scope: z.enum(["all", "teachers", "verified"]),
    rolloutPct: z.number().int().min(0).max(100),
  }),
  z.object({
    kind: z.literal("limits"),
    limits: z.object({
      maxClassesVerified: z.number().int().min(1).max(200),
      maxClassesUnverified: z.number().int().min(1).max(50),
      maxStudentsUnverified: z.number().int().min(1).max(200),
      joinRatePerHour: z.number().int().min(1).max(200),
      maxRecordingBytes: z.number().int().min(100_000).max(20_000_000),
      maxMusicXmlFiles: z.number().int().min(1).max(200),
      aiPerDay: z.number().int().min(1).max(200),
    }),
  }),
  z.object({
    kind: z.literal("maintenance"),
    enabled: z.boolean(),
    until: z.string().nullable().optional(),
    messageVi: z.string().max(240).optional(),
    messageEn: z.string().max(240).optional(),
  }),
  z.object({
    kind: z.literal("premium_enforced"),
    enabled: z.boolean(),
    confirm: z.string(),
  }),
  z.object({
    kind: z.literal("ui_style"),
    preset: z.enum(["classic", "violet"]),
  }),
]);

export async function POST(req: Request) {
  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  const isOwnerOnly = d.kind === "premium_enforced";
  const s = await requireAdminApi(req, isOwnerOnly ? "roles:manage" : "flags:write", {
    write: true,
    fresh: isOwnerOnly,
  });
  if (s instanceof Response) return s;

  const db = sql();

  if (d.kind === "premium_enforced") {
    if (d.confirm !== "XÁC NHẬN" && d.confirm !== "CONFIRM") return json({ error: "confirm_mismatch" }, 400);
    if (d.enabled) {
      const [pay] = await db<{ enabled: boolean }[]>`SELECT enabled FROM service_providers WHERE kind = 'payment' AND enabled = true LIMIT 1`;
      if (!pay) return json({ error: "payment_not_connected" }, 409);
    }
    await db`
      INSERT INTO app_settings (key, value, updated_by, updated_at)
      VALUES ('premium_enforced', ${JSON.stringify({ enabled: d.enabled })}::text::jsonb, ${s.user.id}, now())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`;
    invalidateSettingsCache();
    await writeAdminAudit(s.user.id, "premium_enforced_toggled", "premium_enforced", { enabled: d.enabled }, req);
    return json({ ok: true });
  }

  const key = d.kind === "flag" ? `flag:${d.key}` : d.kind;
  const val =
    d.kind === "flag"
      ? { enabled: d.enabled, scope: d.scope, rolloutPct: d.rolloutPct }
      : d.kind === "limits"
        ? d.limits
        : d.kind === "ui_style"
          ? { preset: d.preset }
          : { enabled: d.enabled, until: d.until ?? null, messageVi: d.messageVi ?? "", messageEn: d.messageEn ?? "" };

  await db`
    INSERT INTO app_settings (key, value, updated_by, updated_at)
    VALUES (${key}, ${JSON.stringify(val)}::text::jsonb, ${s.user.id}, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`;
  invalidateSettingsCache();
  await writeAdminAudit(s.user.id, `setting_updated:${key}`, key, { value: val }, req);
  return json({ ok: true });
}
