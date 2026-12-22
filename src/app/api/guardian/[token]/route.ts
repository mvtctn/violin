import { createHash } from "node:crypto";
import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { withdrawMinorExposure } from "@/lib/guardian-withdraw";
import { deleteUserAccountTx } from "@/lib/delete-account";

export const dynamic = "force-dynamic";
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "not_found" }, 404);
  const hash = sha256(token);
  const db = sql();

  const [row] = await db<{
    id: string;
    child_user_id: string;
    status: string;
    guardian_name: string;
    child_name: string;
    xp: number;
    total_minutes: number;
    lessons_done: number;
    recordings_count: number;
  }[]>`
    SELECT
      pc.id, pc.child_user_id, pc.status, pc.guardian_name,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Học viên Violit') AS child_name,
      p.xp, p.total_minutes,
      (SELECT count(*)::int FROM lesson_progress lp WHERE lp.user_id = p.user_id AND lp.status = 'completed') AS lessons_done,
      (SELECT count(*)::int FROM recordings r WHERE r.user_id = p.user_id) AS recordings_count
    FROM parental_consents pc
    JOIN profiles p ON p.user_id = pc.child_user_id
    WHERE pc.manage_token_hash = ${hash}`;

  if (!row) return json({ error: "not_found" }, 404);

  if (new URL(req.url).searchParams.get("export") === "1") {
    const [lessons, sessions, recordings] = await Promise.all([
      db`SELECT lesson_id, status, best_score, completed_at FROM lesson_progress WHERE user_id = ${row.child_user_id}`,
      db`SELECT practice_date, minutes, kind FROM practice_sessions WHERE user_id = ${row.child_user_id} ORDER BY practice_date DESC`,
      db`SELECT id, lesson_id, title, duration_ms, created_at FROM recordings WHERE user_id = ${row.child_user_id}`,
    ]);
    return new Response(
      JSON.stringify({ childName: row.child_name, xp: row.xp, totalMinutes: row.total_minutes, lessons, sessions, recordings }, null, 2),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="violit-child-data.json"',
          "Cache-Control": "private, no-store",
        },
      },
    );
  }

  return json({ summary: row });
}

const actSchema = z.object({
  action: z.enum(["revoke", "delete"]),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: "not_found" }, 404);
  const parsed = actSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const hash = sha256(token);
  const db = sql();
  const [row] = await db<{ id: string; child_user_id: string }[]>`
    SELECT id, child_user_id FROM parental_consents WHERE manage_token_hash = ${hash}`;
  if (!row) return json({ error: "not_found" }, 404);

  if (parsed.data.action === "revoke") {
    const settle = await db.begin(async (tx) => {
      await tx`UPDATE parental_consents SET status = 'revoked', responded_at = now() WHERE id = ${row.id}`;
      await tx`UPDATE profiles SET guardian_status = 'revoked' WHERE user_id = ${row.child_user_id}`;
      return withdrawMinorExposure(tx, row.child_user_id);
    });
    settle();
    return json({ ok: true, status: "revoked" });
  }

  if (parsed.data.action === "delete") {
    await deleteUserAccountTx(row.child_user_id);
    return json({ ok: true, deleted: true });
  }

  return json({ error: "bad_request" }, 400);
}
