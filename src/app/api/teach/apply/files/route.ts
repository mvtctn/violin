import { z } from "zod";
import { guard, json } from "@/lib/api";
import { sql } from "@/lib/db";
import { featureOnFor } from "@/lib/access";
import { ensureProfile } from "@/lib/progress";
import { detectEvidenceMime } from "@/lib/class-auth";

export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_FILES = 3;
const allowedKinds = new Set(["certificate", "degree", "workplace", "other"]);

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const db = sql();

  const [prof] = await db<{
    teacher_status: string;
    onboarded: boolean;
    is_minor: boolean;
    suspended_at: string | null;
  }[]>`SELECT teacher_status, onboarded, is_minor, suspended_at::text FROM profiles WHERE user_id = ${user.id}`;
  if (!prof || prof.teacher_status === "approved" || prof.suspended_at || !prof.onboarded || prof.is_minor) {
    return json({ error: "forbidden" }, 403);
  }

  // Reject oversized multipart requests before buffering into memory (2 MB file + overhead).
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BYTES + 256 * 1024) return json({ error: "file_too_large" }, 413);

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const file = formData.get("file");
  const rawKind = String(formData.get("kind") ?? "other");
  const kind = allowedKinds.has(rawKind) ? rawKind : "other";
  if (!(file instanceof File)) return json({ error: "missing_file" }, 400);
  if (file.size <= 0 || file.size > MAX_BYTES) return json({ error: "file_too_large" }, 413);

  const buf = Buffer.from(await file.arrayBuffer());
  const detectedMime = detectEvidenceMime(buf);
  if (!detectedMime) return json({ error: "invalid_file_type" }, 400);

  let [open] = await db<{ id: string; status: string }[]>`
    SELECT id, status FROM teacher_applications
    WHERE user_id = ${user.id} AND status IN ('draft', 'submitted', 'needs_info')
    LIMIT 1`;
  if (open?.status === "submitted") return json({ error: "already_submitted" }, 409);

  if (!open) {
    if (!(await featureOnFor("teacher_signups", await ensureProfile(user.id, user.email, user.name)))) {
      return json({ error: "feature_disabled", feature: "teacher_signups" }, 403);
    }
    const [created] = await db<{ id: string; status: string }[]>`
      INSERT INTO teacher_applications (user_id, status, form, files_meta, version)
      VALUES (${user.id}, 'draft', '{}'::jsonb, '[]'::jsonb, 1)
      RETURNING id, status`;
    open = created;
  }

  const [cntRow] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt FROM teacher_application_files WHERE application_id = ${open.id}`;
  if ((cntRow?.cnt ?? 0) >= MAX_FILES) return json({ error: "max_files_reached" }, 409);

  const [inserted] = await db<{ id: string; created_at: string }[]>`
    INSERT INTO teacher_application_files (application_id, kind, mime, size_bytes, data)
    VALUES (${open.id}, ${kind}, ${detectedMime}, ${buf.length}, ${buf})
    RETURNING id, created_at::text`;

  const allFiles = await db<{ id: string; kind: string; mime: string; size_bytes: number }[]>`
    SELECT id, kind, mime, size_bytes FROM teacher_application_files WHERE application_id = ${open.id} ORDER BY created_at ASC`;
  await db`
    UPDATE teacher_applications
    SET files_meta = ${JSON.stringify(allFiles)}::text::jsonb, updated_at = now()
    WHERE id = ${open.id}`;

  return json({
    ok: true,
    applicationId: open.id,
    file: { id: inserted.id, kind, mime: detectedMime, size_bytes: buf.length, created_at: inserted.created_at },
    files: allFiles,
  });
}

export async function DELETE(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const fileId = new URL(req.url).searchParams.get("fileId") ?? "";
  if (!z.string().uuid().safeParse(fileId).success) return json({ error: "bad_request" }, 400);
  const db = sql();

  const [row] = await db<{ id: string; application_id: string }[]>`
    SELECT f.id, f.application_id
    FROM teacher_application_files f
    JOIN teacher_applications a ON a.id = f.application_id
    WHERE f.id = ${fileId} AND a.user_id = ${user.id} AND a.status IN ('draft', 'needs_info')`;
  if (!row) return json({ error: "not_found" }, 404);

  await db`DELETE FROM teacher_application_files WHERE id = ${fileId}`;
  const allFiles = await db<{ id: string; kind: string; mime: string; size_bytes: number }[]>`
    SELECT id, kind, mime, size_bytes FROM teacher_application_files WHERE application_id = ${row.application_id} ORDER BY created_at ASC`;
  await db`
    UPDATE teacher_applications
    SET files_meta = ${JSON.stringify(allFiles)}::text::jsonb, updated_at = now()
    WHERE id = ${row.application_id}`;

  return json({ ok: true, files: allFiles });
}
