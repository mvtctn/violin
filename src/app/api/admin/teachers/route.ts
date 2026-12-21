import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { cleanText } from "@/lib/invite";
import { sendPushToUsers } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "teachers:review", { write: false });
  if (s instanceof Response) return s;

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
    LEFT JOIN profiles p ON p.user_id = a.actor_id
    ORDER BY a.at DESC LIMIT 50`;

  return json({ items, audit });
}

const decisionSchema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "revoked"]),
  note: z.string().max(400).optional(),
});

export async function PATCH(req: Request) {
  const s = await requireAdminApi(req, "teachers:review", { write: true });
  if (s instanceof Response) return s;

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
          reviewer_id = ${s.user.id},
          note_to_teacher = ${note ? cleanText(note, 400) : null}
      WHERE id = ${id}`;
    await tx`
      INSERT INTO teacher_profiles (user_id, verified, updated_at)
      VALUES (${reqRow.user_id}, ${verified}, now())
      ON CONFLICT (user_id) DO UPDATE SET verified = ${verified}, updated_at = now()`;
  });
  await writeAdminAudit(s.user.id, `teacher_verify_${decision}`, reqRow.user_id, { requestId: id, note: note ?? null }, req);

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
