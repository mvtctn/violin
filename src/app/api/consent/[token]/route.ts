import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { withdrawMinorExposure } from "@/lib/guardian-withdraw";
import { invalidateProfileCache } from "@/lib/progress";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "not_found" }, 404);
  const hash = sha256(token);

  const [row] = await sql()<{
    id: string;
    status: string;
    guardian_name: string;
    guardian_email_hint: string;
    expires_at: string;
    child_name: string;
    expired: boolean;
  }[]>`
    SELECT
      pc.id, pc.status, pc.guardian_name, pc.guardian_email_hint,
      pc.expires_at::text, (pc.expires_at < now()) AS expired,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Học viên Violit') AS child_name
    FROM parental_consents pc
    JOIN profiles p ON p.user_id = pc.child_user_id
    WHERE pc.token_hash = ${hash}`;

  if (!row) return json({ error: "not_found" }, 404);
  if (row.status !== "pending") return json({ error: "already_used", status: row.status }, 410);
  if (row.expired) return json({ error: "expired" }, 410);

  return json({ consent: { childName: row.child_name, guardianName: row.guardian_name, hint: row.guardian_email_hint, expiresAt: row.expires_at } });
}

const decideSchema = z.object({
  decision: z.enum(["grant", "deny"]),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "not_found" }, 404);
  const parsed = decideSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const hash = sha256(token);
  const db = sql();
  const [row] = await db<{ id: string; child_user_id: string; status: string; expired: boolean }[]>`
    SELECT id, child_user_id, status, (expires_at < now()) AS expired
    FROM parental_consents WHERE token_hash = ${hash}`;

  if (!row) return json({ error: "not_found" }, 404);
  if (row.status !== "pending") return json({ error: "already_used" }, 410);
  if (row.expired) {
    await db`UPDATE parental_consents SET status = 'expired' WHERE id = ${row.id}`;
    return json({ error: "expired" }, 410);
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  const ipHash = ip ? sha256(ip) : null;
  const nextStatus = parsed.data.decision === "grant" ? "granted" : "denied";
  const manageToken = randomBytes(32).toString("hex");
  const manageHash = sha256(manageToken);

  const updated = await db.begin(async (tx) => {
    const [u] = await tx<{ id: string }[]>`
      UPDATE parental_consents
      SET status = ${nextStatus}, responded_at = now(), manage_token_hash = ${manageHash}, ip_hash = ${ipHash}
      WHERE id = ${row.id} AND status = 'pending' AND expires_at >= now()
      RETURNING id`;
    if (!u) return null;
    await tx`
      UPDATE profiles
      SET guardian_status = ${nextStatus}, is_minor = true, show_on_leaderboard = false, public_profile = false
      WHERE user_id = ${row.child_user_id}`;
    return nextStatus === "denied" ? withdrawMinorExposure(tx, row.child_user_id) : () => invalidateProfileCache(row.child_user_id);
  });
  if (!updated) return json({ error: "already_used" }, 409);
  updated();

  return json({
    ok: true,
    status: nextStatus,
    manageUrl: `${SITE_URL}/guardian/${manageToken}`,
    manageToken,
  });
}
