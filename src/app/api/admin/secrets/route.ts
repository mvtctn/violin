import { z } from "zod";
import * as webpush from "web-push";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { invalidateAppSecrets } from "@/lib/app-secrets";
import { sql } from "@/lib/db";
import { encryptSecret, getMasterKey } from "@/lib/secrets";

export const dynamic = "force-dynamic";

const ALLOWED_SECRETS = ["ANTHROPIC_API_KEY", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "PAYMENT_API_KEY", "APPLE_CLIENT_ID", "APPLE_TEAM_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY"] as const;

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "secrets:manage", { write: false });
  if (s instanceof Response) return s;

  const masterReady = Boolean(getMasterKey());
  const rows = await sql()<{ name: string; last4: string; created_at: string; rotated_at: string | null; revoked_at: string | null }[]>`
    SELECT name, last4, created_at::text, rotated_at::text, revoked_at::text FROM secrets ORDER BY name ASC`;
  const dbMap = new Map(rows.map((r) => [r.name, r]));

  const items = ALLOWED_SECRETS.map((name) => {
    const envSet = Boolean(process.env[name]);
    const rec = dbMap.get(name);
    const dbActive = masterReady && rec && !rec.revoked_at; // thiếu khóa chủ thì không giải mã được
    return {
      name,
      source: dbActive ? "db" : envSet ? "env" : "none",
      last4: dbActive ? rec!.last4 : envSet ? "ENV*" : null,
      createdAt: rec?.created_at ?? null,
      rotatedAt: rec?.rotated_at ?? null,
      revoked: Boolean(rec?.revoked_at),
    };
  });

  return json({ masterReady, items });
}

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set"), name: z.enum(ALLOWED_SECRETS), value: z.string().min(8).max(400), confirm: z.string() }),
  z.object({ action: z.literal("revoke"), name: z.enum(ALLOWED_SECRETS), confirm: z.string() }),
  z.object({ action: z.literal("generateVapid"), confirm: z.string() }),
]);

export async function POST(req: Request) {
  const s = await requireAdminApi(req, "secrets:manage", { write: true, fresh: true });
  if (s instanceof Response) return s;
  if (!getMasterKey()) return json({ error: "master_key_missing" }, 409);

  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;
  if (d.confirm !== "XÁC NHẬN" && d.confirm !== "CONFIRM") return json({ error: "confirm_mismatch" }, 400);

  const db = sql();

  if (d.action === "set") {
    const enc = encryptSecret(d.value.trim());
    await db`
      INSERT INTO secrets (name, ciphertext, iv, tag, last4, created_by, rotated_at, revoked_at)
      VALUES (${d.name}, ${enc.ciphertext}, ${enc.iv}, ${enc.tag}, ${enc.last4}, ${s.user.id}, NULL, NULL)
      ON CONFLICT (name) DO UPDATE SET
        ciphertext = EXCLUDED.ciphertext,
        iv = EXCLUDED.iv,
        tag = EXCLUDED.tag,
        last4 = EXCLUDED.last4,
        rotated_at = now(),
        revoked_at = NULL`;
    invalidateAppSecrets();
    await writeAdminAudit(s.user.id, "secret_saved", d.name, { last4: enc.last4 }, req);
    return json({ ok: true, last4: enc.last4 });
  }

  if (d.action === "revoke") {
    await db`UPDATE secrets SET revoked_at = now() WHERE name = ${d.name}`;
    invalidateAppSecrets();
    await writeAdminAudit(s.user.id, "secret_revoked", d.name, {}, req);
    return json({ ok: true });
  }

  if (d.action === "generateVapid") {
    const keys = webpush.generateVAPIDKeys();
    const pubEnc = encryptSecret(keys.publicKey);
    const privEnc = encryptSecret(keys.privateKey);
    await db.begin(async (tx) => {
      await tx`
        INSERT INTO secrets (name, ciphertext, iv, tag, last4, created_by)
        VALUES ('VAPID_PUBLIC_KEY', ${pubEnc.ciphertext}, ${pubEnc.iv}, ${pubEnc.tag}, ${pubEnc.last4}, ${s.user.id})
        ON CONFLICT (name) DO UPDATE SET ciphertext = EXCLUDED.ciphertext, iv = EXCLUDED.iv, tag = EXCLUDED.tag, last4 = EXCLUDED.last4, rotated_at = now(), revoked_at = NULL`;
      await tx`
        INSERT INTO secrets (name, ciphertext, iv, tag, last4, created_by)
        VALUES ('VAPID_PRIVATE_KEY', ${privEnc.ciphertext}, ${privEnc.iv}, ${privEnc.tag}, ${privEnc.last4}, ${s.user.id})
        ON CONFLICT (name) DO UPDATE SET ciphertext = EXCLUDED.ciphertext, iv = EXCLUDED.iv, tag = EXCLUDED.tag, last4 = EXCLUDED.last4, rotated_at = now(), revoked_at = NULL`;
    });
    invalidateAppSecrets();
    await writeAdminAudit(s.user.id, "vapid_keys_generated", "VAPID", { pubLast4: pubEnc.last4 }, req);
    return json({ ok: true, pubLast4: pubEnc.last4 });
  }

  return json({ error: "bad_request" }, 400);
}
