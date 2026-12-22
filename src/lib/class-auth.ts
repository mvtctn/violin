import "server-only";
import { sql } from "./db";
import { json } from "./api";
import { getLimits } from "./flags";

export type TeacherStatus = "none" | "pending" | "approved" | "rejected" | "revoked" | "suspended";

export type ClassAccess = {
  classId: string;
  teacherId: string;
  memberRole: "teacher" | "co_teacher" | "student";
  status: string;
  isOwner: boolean;
  isStaff: boolean;
  archivedAt: string | null;
  readOnly: boolean;
};

/** Kiểm tra tài khoản có quyền dạy học hiện hành: teacher_status='approved' HOẶC đang trong hạn gia hạn 14 ngày của giáo viên cũ, VÀ không bị khoá. */
export async function isApprovedTeacher(userId: string): Promise<boolean> {
  const [p] = await sql()<{
    teacher_status: TeacherStatus;
    teacher_grace_until: string | null;
    suspended_at: string | null;
  }[]>`
    SELECT teacher_status, teacher_grace_until::text, suspended_at::text
    FROM profiles WHERE user_id = ${userId}`;
  if (!p || p.suspended_at) return false;
  if (p.teacher_status === "approved") return true;
  if (p.teacher_status === "pending" && p.teacher_grace_until && Date.parse(p.teacher_grace_until) > Date.now()) {
    return true;
  }
  return false;
}

/** Trần số lớp và sĩ số: giáo viên đã duyệt dùng mức rộng, giáo viên đang chờ duyệt lại dùng mức hẹp. */
export async function getClassCaps(userId: string): Promise<{ maxClasses: number; maxStudents: number }> {
  const [limits, [p]] = await Promise.all([
    getLimits(),
    sql()<{ teacher_status: TeacherStatus }[]>`SELECT teacher_status FROM profiles WHERE user_id = ${userId}`,
  ]);
  return p?.teacher_status === "approved"
    ? { maxClasses: limits.maxClassesVerified, maxStudents: 200 }
    : { maxClasses: limits.maxClassesUnverified, maxStudents: limits.maxStudentsUnverified };
}

/** Guard bắt buộc cho mọi API dạy học (/api/teach/*, tạo lớp, chấm bài, đồng giảng dạy…). */
export async function requireApprovedTeacher(userId: string): Promise<true | Response> {
  const ok = await isApprovedTeacher(userId);
  if (!ok) return json({ error: "teacher_not_approved" }, 403);
  return true;
}

/** Kiểm tra quyền truy cập lớp ở phía server. Không bao giờ tin client. */
export async function getClassAccess(classId: string, userId: string): Promise<ClassAccess | null> {
  const db = sql();
  const [row] = await db<{
    id: string;
    teacher_id: string;
    archived_at: string | null;
    role: string | null;
    member_role: string | null;
    status: string | null;
    owner_status: TeacherStatus;
    owner_grace: string | null;
    owner_suspended: string | null;
  }[]>`
    SELECT
      c.id, c.teacher_id, c.archived_at::text,
      cm.role, cm.member_role, cm.status,
      op.teacher_status AS owner_status,
      op.teacher_grace_until::text AS owner_grace,
      op.suspended_at::text AS owner_suspended
    FROM classes c
    JOIN profiles op ON op.user_id = c.teacher_id
    LEFT JOIN class_members cm ON cm.class_id = c.id AND cm.user_id = ${userId}
    WHERE c.id = ${classId}`;

  if (!row) return null;
  const isOwner = row.teacher_id === userId;
  const ownerActive =
    !row.owner_suspended &&
    (row.owner_status === "approved" ||
      (row.owner_status === "pending" && !!row.owner_grace && Date.parse(row.owner_grace) > Date.now()));
  const readOnly = !!row.archived_at || !ownerActive;

  const callerCanTeach = await isApprovedTeacher(userId);
  const rawRole: "teacher" | "co_teacher" | "student" = isOwner
    ? "teacher"
    : row.member_role === "co_teacher"
      ? "co_teacher"
      : row.role === "teacher"
        ? "teacher"
        : "student";

  const status = isOwner ? "active" : (row.status ?? "none");
  if (!isOwner && status !== "active") return null;

  // Bị thu hồi hoặc tạm khoá → mất quyền giáo viên ngay ở request kế tiếp
  const isStaff = callerCanTeach && (isOwner || rawRole === "teacher" || rawRole === "co_teacher");
  return {
    classId: row.id,
    teacherId: row.teacher_id,
    memberRole: isStaff ? rawRole : "student",
    status,
    isOwner,
    isStaff,
    archivedAt: row.archived_at,
    readOnly,
  };
}

/** Kiểm tra magic bytes thật ở server (từ chối file đổi đuôi .exe -> .pdf). */
export function detectEvidenceMime(buf: Buffer): "application/pdf" | "image/jpeg" | "image/png" | "image/webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return "application/pdf"; // %PDF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

export async function logClassAudit(
  classId: string,
  actorId: string,
  action: string,
  targetId?: string | null,
  meta?: Record<string, unknown>,
) {
  try {
    await sql()`
      INSERT INTO class_audit (class_id, actor_id, action, target_id, meta)
      VALUES (${classId}, ${actorId}, ${action}, ${targetId ?? null}, ${meta ? JSON.stringify(meta) : null}::text::jsonb)`;
  } catch {
    /* ignore */
  }
}

export async function checkRateLimit(userId: string, action: string, maxCount: number, windowMinutes: number): Promise<boolean> {
  const db = sql();
  const [row] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt
    FROM action_rate_limits
    WHERE user_id = ${userId} AND action = ${action}
      AND at >= now() - (${windowMinutes}::int * interval '1 minute')`;
  return (row?.cnt ?? 0) < maxCount;
}

export async function recordRateLimit(userId: string, action: string) {
  try {
    await sql()`INSERT INTO action_rate_limits (user_id, action) VALUES (${userId}, ${action})`;
  } catch {
    /* ignore */
  }
}

/** Kiểm tra và ghi nhận trong một bước có khóa, để loạt yêu cầu gửi cùng lúc không vượt giới hạn. */
export async function takeRateLimit(userId: string, action: string, maxCount: number, windowMinutes: number): Promise<boolean> {
  return sql().begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`${action}:${userId}`}))`;
    const rows = await tx`
      INSERT INTO action_rate_limits (user_id, action)
      SELECT ${userId}, ${action}
      WHERE (
        SELECT count(*) FROM action_rate_limits
        WHERE user_id = ${userId} AND action = ${action} AND at >= now() - (${windowMinutes}::int * interval '1 minute')
      ) < ${maxCount}
      RETURNING 1`;
    return rows.length > 0;
  });
}

/** Thoát ô CSV an toàn (chống Excel formula injection) + UTF-8 BOM ở đầu file. */
export function csvCell(v: string | number | null | undefined): string {
  const raw = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))];
  return "\uFEFF" + lines.join("\r\n");
}
