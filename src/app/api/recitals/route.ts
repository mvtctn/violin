import { randomBytes } from "node:crypto";
import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { featureOnFor } from "@/lib/access";
import { ensureProfile } from "@/lib/progress";
import { invalidateRecital } from "@/lib/recital-cache";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  recordingId: z.string().uuid(),
  title: z.string().trim().min(2).max(100),
});

async function recitalsOff(user: { id: string; email: string | null; name: string | null }) {
  return !(await featureOnFor("virtual_recitals", await ensureProfile(user.id, user.email, user.name)));
}

const patchSchema = z.object({
  id: z.string().uuid(),
  active: z.boolean(),
});

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const rows = await sql()`
    SELECT id, recording_id, title, share_code, is_public AS active, created_at::text
    FROM recitals
    WHERE user_id = ${user.id}
    ORDER BY created_at DESC LIMIT 20`;
  return json({ items: rows });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  if (await recitalsOff(user)) return json({ error: "feature_disabled", feature: "virtual_recitals" }, 403);
  const parsed = createSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [rec] = await db<{ id: string }[]>`SELECT id FROM recordings WHERE id = ${parsed.data.recordingId} AND user_id = ${user.id}`;
  if (!rec) return json({ error: "forbidden" }, 403);

  const code = randomBytes(5).toString("hex").toUpperCase();
  const [row] = await db<{ id: string; share_code: string }[]>`
    INSERT INTO recitals (user_id, recording_id, title, share_code, is_public)
    VALUES (${user.id}, ${rec.id}, ${parsed.data.title}, ${code}, false)
    RETURNING id, share_code`;

  return json({ ok: true, id: row.id, shareCode: row.share_code });
}

export async function PATCH(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  if (parsed.data.active) {
    if (await recitalsOff(user)) return json({ error: "feature_disabled", feature: "virtual_recitals" }, 403);
    const [prof] = await sql()<{ is_minor: boolean; guardian_status: string }[]>`
      SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${user.id}`;
    if (prof?.is_minor && prof.guardian_status !== "granted") {
      return json({ error: "guardian_consent_required" }, 403);
    }
  }

  const [row] = await sql()<{ share_code: string }[]>`
    UPDATE recitals SET is_public = ${parsed.data.active}
    WHERE id = ${parsed.data.id} AND user_id = ${user.id}
    RETURNING share_code`;
  if (!row) return json({ error: "not_found" }, 404);
  invalidateRecital(row.share_code);
  return json({ ok: true });
}
