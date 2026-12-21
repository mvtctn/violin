import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { cleanText } from "@/lib/invite";
import { sendPushToUsers } from "@/lib/push";

export const dynamic = "force-dynamic";

async function requireAdmin(userId: string): Promise<boolean> {
  const [row] = await sql()<{ is_admin: boolean }[]>`SELECT is_admin FROM profiles WHERE user_id = ${userId}`;
  return !!row?.is_admin;
}

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  if (!(await requireAdmin(user.id))) return json({ error: "not_found" }, 404);

  const items = await sql()`
    SELECT
      tv.id, tv.user_id, tv.status, tv.submitted_at::text, tv.reviewed_at::text,
      tv.note_to_teacher, tv.evidence_text, tv.evidence_url, tv.files_meta,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Teacher') AS teacher_name,
      COALESCE(tp.headline, '') AS headline,
      tp.experience_years
    FROM teacher_verifications tv
    JOIN profiles p ON p.user_id = tv.user_id
    LEFT JOIN teacher_profiles tp ON tp.user_id = tv.user_id
    ORDER BY (tv.status = 'pending') DESC, tv.submitted_at DESC LIMIT 100`;

  const audit = await sql()`
    SELECT a.id, a.action, a.target_id, a.meta, a.at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Admin') AS actor_name
    FROM admin_audit a
    JOIN profiles p ON p.user_id = a.actor_id
    ORDER BY a.at DESC LIMIT 50`;

  return json({ items, audit });
}

const decisionSchema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "revoked"]),
  note: z.string().max(400).optional(),
});

export async function PATCH(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  if (!(await requireAdmin(user.id))) return json({ error: "not_found" }, 404);

  const parsed = decisionSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const { id, decision, note } = parsed.data;
  if ((decision === "rejected" || decision === "revoked") && !note?.trim()) {
    return json({ error: "reason_required" }, 400);
  }

  const db = sql();
  const [reqRow] = await db<{ user_id: string }[]>`SELECT user_id FROM teacher_verifications WHERE id = ${id}`;
  if (!reqRow) return json({ error: "not_found" }, 404);

  const verified = decision === "approved";
  await db.begin(async (tx) => {
    await tx`
      UPDATE teacher_verifications
      SET status = ${decision},
          reviewed_at = now(),
          reviewer_id = ${user.id},
          note_to_teacher = ${note ? cleanText(note, 400) : null}
      WHERE id = ${id}`;
    await tx`
      INSERT INTO teacher_profiles (user_id, verified, updated_at)
      VALUES (${reqRow.user_id}, ${verified}, now())
      ON CONFLICT (user_id) DO UPDATE SET verified = ${verified}, updated_at = now()`;
    await tx`
      INSERT INTO admin_audit (actor_id, action, target_id, meta)
      VALUES (${user.id}, ${"teacher_verify_" + decision}, ${reqRow.user_id}, ${JSON.stringify({ requestId: id, note: note ?? null })}::jsonb)`;
  });

  void sendPushToUsers(
    [reqRow.user_id],
    {
      title: verified ? "Hồ sơ giáo viên đã được xác minh ✓" : "Cập nhật hồ sơ xác minh giáo viên",
      body: note?.trim() || (verified ? "Bạn đã nhận huy hiệu Giáo viên đã xác minh." : "Vui lòng kiểm tra trong mục Hồ sơ giáo viên."),
      url: "/profile",
    },
    {
      title: verified ? "Teacher profile verified ✓" : "Teacher verification update",
      body: note?.trim() || (verified ? "You now have the Verified Teacher badge." : "Check your Teacher Profile tab for details."),
      url: "/profile",
    },
  );

  return json({ ok: true, verified });
}
