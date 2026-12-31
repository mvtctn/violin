import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { invalidateProfileCache } from "@/lib/progress";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "reports:handle", { write: false });
  if (s instanceof Response) return s;

  const db = sql();
  const [reports, classes] = await Promise.all([
    db`
      SELECT r.id, r.target_type, r.target_id, r.reason, r.status, r.resolution, r.created_at::text, r.handled_at::text,
        COALESCE(NULLIF(trim(p.display_name), ''), 'User') AS reporter_name
      FROM content_reports r
      LEFT JOIN profiles p ON p.user_id = r.reporter_id
      ORDER BY (r.status = 'open') DESC, r.created_at DESC LIMIT 100`,
    db`
      SELECT c.id, c.name, c.join_mode, c.archived_at::text,
        COALESCE(NULLIF(trim(p.display_name), ''), 'Teacher') AS teacher_name,
        (SELECT count(*)::int FROM class_members m WHERE m.class_id = c.id AND m.role = 'student' AND m.status = 'active') AS students_count
      FROM classes c
      LEFT JOIN profiles p ON p.user_id = c.teacher_id
      ORDER BY c.created_at DESC LIMIT 100`,
  ]);
  return json({ reports, classes });
}

const postSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("resolveReport"),
    reportId: z.string().uuid(),
    status: z.enum(["dismissed", "hidden", "suspended"]),
    resolution: z.string().max(300).optional(),
  }),
  z.object({
    kind: z.literal("archiveClass"),
    classId: z.string().uuid(),
  }),
]);

export async function POST(req: Request) {
  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  const s = await requireAdminApi(req, d.kind === "archiveClass" ? "classes:write" : "reports:handle", { write: true });
  if (s instanceof Response) return s;

  const db = sql();
  if (d.kind === "resolveReport") {
    const [rep] = await db<{ id: string; target_type: string; target_id: string }[]>`
      SELECT id, target_type, target_id FROM content_reports WHERE id = ${d.reportId}`;
    if (!rep) return json({ error: "not_found" }, 404);
    await db`
      UPDATE content_reports
      SET status = ${d.status}, resolution = ${d.resolution ?? null}, handled_by = ${s.user.id}, handled_at = now()
      WHERE id = ${d.reportId}`;
    if (d.status === "hidden" && rep.target_type === "recital") {
      await db`UPDATE recitals SET is_public = false WHERE id::text = ${rep.target_id} OR share_code = ${rep.target_id}`;
    }
    if (d.status === "hidden" && rep.target_type === "comment") {
      await db`DELETE FROM ensemble_comments WHERE id::text = ${rep.target_id}`;
      await db`DELETE FROM comments WHERE id::text = ${rep.target_id}`;
    }
    if (d.status === "hidden" && rep.target_type === "profile") {
      await db`UPDATE profiles SET public_profile = false WHERE user_id = ${rep.target_id}`;
      invalidateProfileCache(rep.target_id);
    }
    await writeAdminAudit(s.user.id, `report_${d.status}`, rep.id, { targetType: rep.target_type, targetId: rep.target_id }, req);
    return json({ ok: true });
  }

  if (d.kind === "archiveClass") {
    await db`UPDATE classes SET archived_at = now(), join_mode = 'closed' WHERE id = ${d.classId}`;
    await writeAdminAudit(s.user.id, "class_archived_by_admin", d.classId, {}, req);
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
