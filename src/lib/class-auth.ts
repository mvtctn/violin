import "server-only";
import { sql } from "./db";

export type ClassAccess = {
  classId: string;
  teacherId: string;
  memberRole: "teacher" | "co_teacher" | "student";
  status: string;
  isOwner: boolean;
  isStaff: boolean;
  archivedAt: string | null;
};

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
  }[]>`
    SELECT
      c.id, c.teacher_id, c.archived_at::text,
      cm.role, cm.member_role, cm.status
    FROM classes c
    LEFT JOIN class_members cm ON cm.class_id = c.id AND cm.user_id = ${userId}
    WHERE c.id = ${classId}`;

  if (!row) return null;
  const isOwner = row.teacher_id === userId;
  const effectiveRole: "teacher" | "co_teacher" | "student" = isOwner
    ? "teacher"
    : row.member_role === "co_teacher"
      ? "co_teacher"
      : row.role === "teacher"
        ? "teacher"
        : "student";
  const status = isOwner ? "active" : (row.status ?? "none");
  if (!isOwner && status !== "active") return null;

  return {
    classId: row.id,
    teacherId: row.teacher_id,
    memberRole: effectiveRole,
    status,
    isOwner,
    isStaff: isOwner || effectiveRole === "teacher" || effectiveRole === "co_teacher",
    archivedAt: row.archived_at,
  };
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
      VALUES (${classId}, ${actorId}, ${action}, ${targetId ?? null}, ${meta ? JSON.stringify(meta) : null}::jsonb)`;
  } catch {
    /* audit failure should not break primary flow */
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
