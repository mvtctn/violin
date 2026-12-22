import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { invalidateProfileCache } from "@/lib/progress";
import { cleanText } from "@/lib/invite";
import { sendPushToUsers } from "@/lib/push";
import { sendMail } from "@/lib/mailer";
import { buildTeacherDecisionEmail } from "@/lib/email-templates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "teachers:review", { write: false });
  if (s instanceof Response) return s;

  const statusFilter = new URL(req.url).searchParams.get("status") ?? "all";
  const db = sql();

  const allItems = await db<{
    id: string;
    user_id: string;
    status: string;
    form: Record<string, unknown>;
    files_meta: { id: string; kind: string; mime: string; size_bytes: number }[];
    submitted_at: string | null;
    reviewed_at: string | null;
    decision_reason: string | null;
    admin_notes: string | null;
    version: number;
    created_at: string;
    teacher_name: string;
    teacher_status: string;
    account_created_at: string | null;
    active_classes: number;
    reports_count: number;
  }[]>`
    SELECT
      ta.id, ta.user_id, ta.status, ta.form, ta.files_meta,
      ta.submitted_at::text, ta.reviewed_at::text, ta.decision_reason, ta.admin_notes,
      ta.version, ta.created_at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Applicant') AS teacher_name,
      p.teacher_status,
      p.created_at::text AS account_created_at,
      (SELECT count(*)::int FROM classes c WHERE c.teacher_id = ta.user_id AND c.archived_at IS NULL) AS active_classes,
      (SELECT count(*)::int FROM content_reports cr WHERE cr.target_type = 'profile' AND cr.target_id = ta.user_id) AS reports_count
    FROM teacher_applications ta
    JOIN profiles p ON p.user_id = ta.user_id
    ORDER BY
      (ta.status = 'submitted') DESC,
      (ta.status = 'needs_info') DESC,
      COALESCE(ta.submitted_at, ta.updated_at) ASC
    LIMIT 150`;

  const now = Date.now();
  const enriched = allItems.map((it) => {
    const waitMs = it.status === "submitted" && it.submitted_at ? Math.max(0, now - Date.parse(it.submitted_at)) : 0;
    const waitDays = +(waitMs / 86400_000).toFixed(1);
    return { ...it, waitDays, isOverdue: waitDays > 3 };
  });

  const filtered = statusFilter === "all" ? enriched : enriched.filter((x) => x.status === statusFilter);
  const stats = {
    pending: enriched.filter((x) => x.status === "submitted").length,
    overdue: enriched.filter((x) => x.isOverdue).length,
    needsInfo: enriched.filter((x) => x.status === "needs_info").length,
    approved: enriched.filter((x) => x.status === "approved").length,
  };

  const audit = await db`
    SELECT a.id, a.action, a.target_id, a.meta, a.at::text,
      COALESCE(NULLIF(trim(p.display_name), ''), 'Admin') AS actor_name
    FROM admin_audit a
    LEFT JOIN profiles p ON p.user_id = a.actor_id
    WHERE a.action LIKE 'teacher_%'
    ORDER BY a.at DESC LIMIT 50`;

  return json({ items: filtered, stats, audit });
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("decision"),
    id: z.string().uuid(),
    decision: z.enum(["approved", "needs_info", "rejected", "revoked", "suspended"]),
    note: z.string().max(500).optional(),
  }),
  z.object({
    action: z.literal("saveNotes"),
    id: z.string().uuid(),
    adminNotes: z.string().max(1000),
  }),
]);

export async function PATCH(req: Request) {
  const s = await requireAdminApi(req, "teachers:review", { write: true });
  if (s instanceof Response) return s;

  const parsed = patchSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const db = sql();

  if (parsed.data.action === "saveNotes") {
    await db`
      UPDATE teacher_applications
      SET admin_notes = ${parsed.data.adminNotes.slice(0, 1000)}, updated_at = now()
      WHERE id = ${parsed.data.id}`;
    await writeAdminAudit(s.user.id, "teacher_app_notes_updated", parsed.data.id, {}, req);
    return json({ ok: true });
  }

  const { id, decision, note } = parsed.data;
  if (decision !== "approved" && !note?.trim()) {
    return json({ error: "reason_required" }, 400);
  }

  const [app] = await db<{ user_id: string; form: Record<string, unknown> }[]>`
    SELECT user_id, form FROM teacher_applications WHERE id = ${id}`;
  if (!app) return json({ error: "not_found" }, 404);

  const cleanNote = note?.trim() ? cleanText(note, 500) : null;
  const appStatus = decision === "revoked" || decision === "suspended" ? "rejected" : decision;

  await db.begin(async (tx) => {
    if (decision === "approved") {
      const formMethod = typeof app.form?.methodBio === "string" ? cleanText(app.form.methodBio, 120) : null;
      const formExp = typeof app.form?.teachingYears === "number" ? Math.max(0, Math.min(70, Math.round(app.form.teachingYears))) : null;
      const formLevels = Array.isArray(app.form?.levels) ? app.form.levels.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
      const formLangs = Array.isArray(app.form?.languages) ? app.form.languages.filter((x): x is string => typeof x === "string").slice(0, 4) : [];

      await tx`
        UPDATE teacher_applications
        SET status = 'approved', reviewed_at = now(), reviewer_id = ${s.user.id}, decision_reason = ${cleanNote}, updated_at = now()
        WHERE id = ${id}`;
      await tx`
        UPDATE profiles
        SET teacher_status = 'approved', role = 'teacher', teacher_grace_until = NULL, updated_at = now()
        WHERE user_id = ${app.user_id}`;
      await tx`
        INSERT INTO teacher_profiles (user_id, headline, experience_years, teaching_levels, languages, verified, updated_at)
        VALUES (${app.user_id}, ${formMethod}, ${formExp}, ${formLevels}, ${formLangs}, true, now())
        ON CONFLICT (user_id) DO UPDATE SET
          headline = COALESCE(EXCLUDED.headline, teacher_profiles.headline),
          experience_years = COALESCE(EXCLUDED.experience_years, teacher_profiles.experience_years),
          teaching_levels = CASE WHEN array_length(EXCLUDED.teaching_levels, 1) > 0 THEN EXCLUDED.teaching_levels ELSE teacher_profiles.teaching_levels END,
          languages = CASE WHEN array_length(EXCLUDED.languages, 1) > 0 THEN EXCLUDED.languages ELSE teacher_profiles.languages END,
          verified = true,
          updated_at = now()`;
    } else if (decision === "needs_info") {
      await tx`
        UPDATE teacher_applications
        SET status = 'needs_info', reviewed_at = now(), reviewer_id = ${s.user.id}, decision_reason = ${cleanNote}, updated_at = now()
        WHERE id = ${id}`;
      await tx`
        UPDATE profiles SET teacher_status = 'pending', updated_at = now()
        WHERE user_id = ${app.user_id} AND teacher_status <> 'approved'`;
    } else if (decision === "rejected") {
      await tx`
        UPDATE teacher_applications
        SET status = 'rejected', reviewed_at = now(), reviewer_id = ${s.user.id}, decision_reason = ${cleanNote}, updated_at = now()
        WHERE id = ${id}`;
      await tx`
        UPDATE profiles
        SET teacher_status = CASE WHEN teacher_status = 'approved' THEN teacher_status ELSE 'rejected' END,
            updated_at = now()
        WHERE user_id = ${app.user_id}`;
    } else {
      // revoked or suspended
      await tx`
        UPDATE teacher_applications
        SET decision_reason = ${cleanNote}, reviewed_at = now(), reviewer_id = ${s.user.id}, updated_at = now()
        WHERE id = ${id}`;
      await tx`
        UPDATE profiles
        SET teacher_status = ${decision}, role = 'student', teacher_grace_until = NULL, updated_at = now()
        WHERE user_id = ${app.user_id}`;
      await tx`
        UPDATE teacher_profiles SET verified = false, updated_at = now()
        WHERE user_id = ${app.user_id}`;
      await tx`
        UPDATE class_members
        SET status = 'left'
        WHERE user_id = ${app.user_id} AND member_role = 'co_teacher' AND status = 'active'`;
    }
  });

  invalidateProfileCache(app.user_id);
  await writeAdminAudit(
    s.user.id,
    `teacher_app_${decision}`,
    app.user_id,
    { applicationId: id, appStatus, note: cleanNote },
    req,
  );

  const viTitle =
    decision === "approved"
      ? "Chúc mừng! Đơn giáo viên đã được duyệt ✓"
      : decision === "needs_info"
        ? "Đơn giáo viên cần bổ sung thông tin"
        : decision === "rejected"
          ? "Cập nhật đơn đăng ký giáo viên"
          : "Quyền giáo viên đã bị thu hồi / tạm dừng";
  const enTitle =
    decision === "approved"
      ? "Teacher application approved ✓"
      : decision === "needs_info"
        ? "More info needed for your application"
        : decision === "rejected"
          ? "Teacher application update"
          : "Teaching access revoked / suspended";

  void sendPushToUsers(
    [app.user_id],
    { title: viTitle, body: cleanNote || (decision === "approved" ? "Khu Dạy học (/teach) đã mở." : "Vui lòng kiểm tra /teach/apply."), url: decision === "approved" ? "/teach" : "/teach/apply" },
    { title: enTitle, body: cleanNote || (decision === "approved" ? "Your /teach workspace is now open." : "Please check /teach/apply."), url: decision === "approved" ? "/teach" : "/teach/apply" },
  );

  const [targetProfile] = await db<{ email: string | null; display_name: string | null; locale: string | null }[]>`
    SELECT email, display_name, locale FROM profiles WHERE user_id = ${app.user_id} LIMIT 1`;
  if (targetProfile?.email) {
    void sendMail(
      buildTeacherDecisionEmail({
        to: targetProfile.email,
        name: targetProfile.display_name,
        decision,
        note: cleanNote,
        en: targetProfile.locale === "en",
      }),
      { template: `teacher_${decision}` },
    );
  }

  return json({ ok: true, decision });
}
