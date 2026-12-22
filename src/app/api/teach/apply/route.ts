import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { featureOnFor } from "@/lib/access";
import { ensureProfile, invalidateProfileCache } from "@/lib/progress";
import { cleanText } from "@/lib/invite";
import { sendPushToUsers } from "@/lib/push";
import { TEACHER_CODE_VERSION } from "@/content/legal/teacher-code";

export const dynamic = "force-dynamic";

const safeHttpUrl = z
  .string()
  .trim()
  .max(400)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "invalid_url");

const teacherAppFormSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  displayName: z.string().trim().min(2).max(60),
  city: z.string().trim().min(2).max(60),
  languages: z.array(z.enum(["vi", "en", "other"])).min(1).max(4),
  phone: z.string().trim().max(24).optional().default(""),
  school: z.string().trim().min(2).max(160),
  teacherName: z.string().trim().max(120).optional().default(""),
  studyYears: z.number().int().min(0).max(60),
  degrees: z.string().trim().max(600).optional().default(""),
  achievements: z.string().trim().max(800).optional().default(""),
  teachingYears: z.number().int().min(0).max(60),
  audiences: z.array(z.enum(["kids", "teens", "adults"])).min(1).max(3),
  levels: z.array(z.string().max(16)).min(1).max(8),
  formats: z.array(z.enum(["online", "in_person"])).min(1).max(2),
  workplace: z.string().trim().min(2).max(200),
  methodBio: z.string().trim().min(200).max(1000),
  videoUrl: safeHttpUrl.optional().default(""),
  commitTruth: z.literal(true),
  commitCodeOfConduct: z.literal(true),
  commitReviewConsent: z.literal(true),
  codeVersion: z.string().max(32).optional().default(TEACHER_CODE_VERSION),
});

const draftFormSchema = z.object({
  fullName: z.string().max(80).optional(),
  displayName: z.string().max(60).optional(),
  city: z.string().max(60).optional(),
  languages: z.array(z.string().max(16)).max(4).optional(),
  phone: z.string().max(24).optional(),
  school: z.string().max(160).optional(),
  teacherName: z.string().max(120).optional(),
  studyYears: z.number().int().min(0).max(60).optional(),
  degrees: z.string().max(600).optional(),
  achievements: z.string().max(800).optional(),
  teachingYears: z.number().int().min(0).max(60).optional(),
  audiences: z.array(z.string().max(16)).max(3).optional(),
  levels: z.array(z.string().max(16)).max(8).optional(),
  formats: z.array(z.string().max(16)).max(2).optional(),
  workplace: z.string().max(200).optional(),
  methodBio: z.string().max(1000).optional(),
  videoUrl: z.string().max(400).optional(),
  commitTruth: z.boolean().optional(),
  commitCodeOfConduct: z.boolean().optional(),
  commitReviewConsent: z.boolean().optional(),
  codeVersion: z.string().max(32).optional(),
});

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("saveDraft"), form: draftFormSchema }),
  z.object({ action: z.literal("submit"), form: draftFormSchema }),
  z.object({ action: z.literal("withdraw") }),
]);

function sanitizeDraftForm(raw: z.infer<typeof draftFormSchema>) {
  return {
    fullName: raw.fullName ? cleanText(raw.fullName, 80) : "",
    displayName: raw.displayName ? cleanText(raw.displayName, 60) : "",
    city: raw.city ? cleanText(raw.city, 60) : "",
    languages: (raw.languages ?? ["vi"]).filter((x) => ["vi", "en", "other"].includes(x)),
    phone: raw.phone ? cleanText(raw.phone, 24) : "",
    school: raw.school ? cleanText(raw.school, 160) : "",
    teacherName: raw.teacherName ? cleanText(raw.teacherName, 120) : "",
    studyYears: typeof raw.studyYears === "number" ? raw.studyYears : 0,
    degrees: raw.degrees ? cleanText(raw.degrees, 600) : "",
    achievements: raw.achievements ? cleanText(raw.achievements, 800) : "",
    teachingYears: typeof raw.teachingYears === "number" ? raw.teachingYears : 0,
    audiences: (raw.audiences ?? []).filter((x) => ["kids", "teens", "adults"].includes(x)),
    levels: (raw.levels ?? []).filter((x) => /^l[1-8]$/.test(x)),
    formats: (raw.formats ?? []).filter((x) => ["online", "in_person"].includes(x)),
    workplace: raw.workplace ? cleanText(raw.workplace, 200) : "",
    methodBio: raw.methodBio ? raw.methodBio.slice(0, 1000) : "",
    videoUrl: raw.videoUrl ? raw.videoUrl.trim().slice(0, 400) : "",
    commitTruth: !!raw.commitTruth,
    commitCodeOfConduct: !!raw.commitCodeOfConduct,
    commitReviewConsent: !!raw.commitReviewConsent,
    codeVersion: TEACHER_CODE_VERSION,
  };
}

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  const db = sql();

  const [prof] = await db<{
    teacher_status: string;
    teacher_grace_until: string | null;
    onboarded: boolean;
    is_minor: boolean;
    suspended_at: string | null;
    display_name: string;
    city: string | null;
  }[]>`
    SELECT teacher_status, teacher_grace_until::text, onboarded, is_minor, suspended_at::text, display_name, city
    FROM profiles WHERE user_id = ${user.id}`;
  if (!prof) return json({ error: "not_found" }, 404);

  const [lastRej] = await db<{ reviewed_at: string }[]>`
    SELECT reviewed_at::text FROM teacher_applications
    WHERE user_id = ${user.id} AND status = 'rejected' AND reviewed_at IS NOT NULL
    ORDER BY reviewed_at DESC LIMIT 1`;

  const [sub30] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt FROM teacher_applications
    WHERE user_id = ${user.id} AND submitted_at >= now() - interval '30 days'`;

  const nextEligibleMs = lastRej ? Date.parse(lastRej.reviewed_at) + 7 * 86400_000 : 0;
  const inCooldown = nextEligibleMs > Date.now();
  const submitsLast30d = sub30?.cnt ?? 0;

  let eligible = true;
  let ineligibleReason: string | null = null;
  if (prof.teacher_status === "approved") {
    eligible = false;
    ineligibleReason = "already_approved";
  } else if (prof.suspended_at || prof.teacher_status === "suspended") {
    eligible = false;
    ineligibleReason = "suspended";
  } else if (!prof.onboarded) {
    eligible = false;
    ineligibleReason = "not_onboarded";
  } else if (prof.is_minor) {
    eligible = false;
    ineligibleReason = "is_minor";
  } else if (inCooldown) {
    eligible = false;
    ineligibleReason = "cooldown_7d";
  } else if (submitsLast30d >= 3) {
    eligible = false;
    ineligibleReason = "rate_limit_30d";
  }

  // Không bao giờ trả admin_notes cho người nộp
  const apps = await db<{
    id: string;
    status: string;
    form: Record<string, unknown>;
    files_meta: { id: string; kind: string; mime: string; size_bytes: number; name?: string }[];
    submitted_at: string | null;
    reviewed_at: string | null;
    decision_reason: string | null;
    version: number;
    created_at: string;
    updated_at: string;
  }[]>`
    SELECT id, status, form, files_meta, submitted_at::text, reviewed_at::text, decision_reason, version, created_at::text, updated_at::text
    FROM teacher_applications
    WHERE user_id = ${user.id}
    ORDER BY updated_at DESC LIMIT 20`;

  const openApp = apps.find((a) => a.status === "draft" || a.status === "submitted" || a.status === "needs_info") ?? null;
  const files = openApp
    ? await db<{ id: string; kind: string; mime: string; size_bytes: number; created_at: string }[]>`
        SELECT id, kind, mime, size_bytes, created_at::text
        FROM teacher_application_files
        WHERE application_id = ${openApp.id}
        ORDER BY created_at ASC`
    : [];

  return json({
    teacherStatus: prof.teacher_status,
    teacherGraceUntil: prof.teacher_grace_until,
    onboarded: prof.onboarded,
    isMinor: prof.is_minor,
    suspended: !!prof.suspended_at,
    defaults: { displayName: prof.display_name, city: prof.city ?? "" },
    eligible,
    ineligibleReason,
    nextEligibleAt: inCooldown ? new Date(nextEligibleMs).toISOString() : null,
    submitsLast30d,
    openApp: openApp ? { ...openApp, files } : null,
    lastClosedApp: apps.find((a) => a.status !== "draft" && a.status !== "submitted" && a.status !== "needs_info") ?? null,
    history: apps.map((a) => ({
      id: a.id,
      status: a.status,
      version: a.version,
      submitted_at: a.submitted_at,
      reviewed_at: a.reviewed_at,
      decision_reason: a.decision_reason,
    })),
  });
}

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const db = sql();

  const [prof] = await db<{
    teacher_status: string;
    onboarded: boolean;
    is_minor: boolean;
    suspended_at: string | null;
  }[]>`SELECT teacher_status, onboarded, is_minor, suspended_at::text FROM profiles WHERE user_id = ${user.id}`;
  if (!prof) return json({ error: "not_found" }, 404);

  if (parsed.data.action === "withdraw") {
    const [open] = await db<{ id: string; status: string }[]>`
      SELECT id, status FROM teacher_applications
      WHERE user_id = ${user.id} AND status IN ('draft', 'submitted', 'needs_info')
      LIMIT 1`;
    if (!open) return json({ error: "not_found" }, 404);
    await db.begin(async (tx) => {
      await tx`
        UPDATE teacher_applications
        SET status = 'withdrawn', updated_at = now()
        WHERE id = ${open.id}`;
      await tx`
        UPDATE profiles
        SET teacher_status = 'none', updated_at = now()
        WHERE user_id = ${user.id} AND teacher_status = 'pending' AND (teacher_grace_until IS NULL OR teacher_grace_until < now())`;
    });
    invalidateProfileCache(user.id);
    return json({ ok: true });
  }

  if (prof.teacher_status === "approved") return json({ error: "already_approved" }, 409);
  if (prof.suspended_at || prof.teacher_status === "suspended") return json({ error: "suspended" }, 403);
  if (!prof.onboarded) return json({ error: "not_onboarded" }, 403);
  if (prof.is_minor) return json({ error: "is_minor" }, 403);

  const [existingOpen] = await db<{ id: string; status: string; version: number }[]>`
    SELECT id, status, version FROM teacher_applications
    WHERE user_id = ${user.id} AND status IN ('draft', 'submitted', 'needs_info')
    LIMIT 1`;

  if (existingOpen?.status === "submitted") {
    return json({ error: "already_submitted" }, 409);
  }

  // Đóng nhận đơn mới; đơn đang được yêu cầu bổ sung vẫn nộp lại được
  if (existingOpen?.status !== "needs_info" && !(await featureOnFor("teacher_signups", await ensureProfile(user.id, user.email, user.name)))) {
    return json({ error: "feature_disabled", feature: "teacher_signups" }, 403);
  }

  const sanitized = sanitizeDraftForm(parsed.data.form);

  if (parsed.data.action === "saveDraft") {
    if (existingOpen) {
      await db`
        UPDATE teacher_applications
        SET form = ${JSON.stringify(sanitized)}::text::jsonb, updated_at = now()
        WHERE id = ${existingOpen.id}`;
      return json({ ok: true, id: existingOpen.id, status: existingOpen.status });
    }
    const [created] = await db<{ id: string }[]>`
      INSERT INTO teacher_applications (user_id, status, form, files_meta, version)
      VALUES (${user.id}, 'draft', ${JSON.stringify(sanitized)}::text::jsonb, '[]'::jsonb, 1)
      RETURNING id`;
    return json({ ok: true, id: created.id, status: "draft" });
  }

  // action === "submit"
  const [lastRej] = await db<{ reviewed_at: string }[]>`
    SELECT reviewed_at::text FROM teacher_applications
    WHERE user_id = ${user.id} AND status = 'rejected' AND reviewed_at IS NOT NULL
    ORDER BY reviewed_at DESC LIMIT 1`;
  if (lastRej && Date.parse(lastRej.reviewed_at) + 7 * 86400_000 > Date.now()) {
    return json({ error: "cooldown_7d" }, 429);
  }

  const [sub30] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt FROM teacher_applications
    WHERE user_id = ${user.id} AND submitted_at >= now() - interval '30 days'`;
  if ((sub30?.cnt ?? 0) >= 3 && existingOpen?.status !== "needs_info") {
    return json({ error: "rate_limit_30d" }, 429);
  }

  const fullCheck = teacherAppFormSchema.safeParse(sanitized);
  if (!fullCheck.success) {
    return json(
      {
        error: "validation_failed",
        issues: fullCheck.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      400,
    );
  }

  const fileCount = existingOpen
    ? (
        await db<{ cnt: number }[]>`
          SELECT count(*)::int AS cnt FROM teacher_application_files WHERE application_id = ${existingOpen.id}`
      )[0]?.cnt ?? 0
    : 0;
  if (!fullCheck.data.videoUrl && fileCount === 0) {
    return json({ error: "evidence_required" }, 400);
  }

  let appId: string;
  if (existingOpen) {
    const nextVersion = existingOpen.status === "needs_info" ? existingOpen.version + 1 : existingOpen.version;
    await db.begin(async (tx) => {
      await tx`
        UPDATE teacher_applications
        SET status = 'submitted',
            form = ${JSON.stringify(fullCheck.data)}::text::jsonb,
            submitted_at = now(),
            version = ${nextVersion},
            updated_at = now()
        WHERE id = ${existingOpen.id}`;
      await tx`
        UPDATE profiles SET teacher_status = 'pending', updated_at = now()
        WHERE user_id = ${user.id} AND teacher_status <> 'approved'`;
    });
    appId = existingOpen.id;
  } else {
    const [created] = await db.begin(async (tx) => {
      const rows = await tx<{ id: string }[]>`
        INSERT INTO teacher_applications (user_id, status, form, files_meta, submitted_at, version)
        VALUES (${user.id}, 'submitted', ${JSON.stringify(fullCheck.data)}::text::jsonb, '[]'::jsonb, now(), 1)
        RETURNING id`;
      await tx`
        UPDATE profiles SET teacher_status = 'pending', updated_at = now()
        WHERE user_id = ${user.id} AND teacher_status <> 'approved'`;
      return rows;
    });
    appId = created.id;
  }

  invalidateProfileCache(user.id);

  // Thông báo cho các admin duyệt đơn (owner, admin, support)
  const admins = await db<{ user_id: string }[]>`
    SELECT user_id FROM profiles WHERE admin_role IN ('owner', 'admin', 'support')`;
  if (admins.length > 0) {
    void sendPushToUsers(
      admins.map((a) => a.user_id),
      {
        title: "Đơn đăng ký giáo viên mới",
        body: `${fullCheck.data.displayName} vừa nộp đơn chờ duyệt.`,
        url: "/admin/teachers",
      },
      {
        title: "New teacher application",
        body: `${fullCheck.data.displayName} submitted an application.`,
        url: "/admin/teachers",
      },
    );
  }

  return json({ ok: true, id: appId, status: "submitted" });
}
