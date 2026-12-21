import "server-only";
import { createHmac } from "node:crypto";
import { sql } from "./db";
import { isApprovedTeacher } from "./class-auth";

export type EnsembleRole = "owner" | "editor" | "performer" | "listener";

export type EnsembleLimits = {
  takeMaxBytes: number;
  takeMaxMs: number;
  projectMaxBytes: number;
  userMaxBytes: number;
};

export const DEFAULT_ENSEMBLE_LIMITS: EnsembleLimits = {
  takeMaxBytes: 15 * 1024 * 1024,
  takeMaxMs: 8 * 60 * 1000,
  projectMaxBytes: 200 * 1024 * 1024,
  userMaxBytes: 500 * 1024 * 1024,
};

export async function getEnsembleLimits(): Promise<EnsembleLimits> {
  try {
    const [row] = await sql()<{ value: Partial<EnsembleLimits> }[]>`
      SELECT value FROM app_settings WHERE key = 'ensemble_limits'`;
    const v = row?.value ?? {};
    return {
      takeMaxBytes: typeof v.takeMaxBytes === "number" && v.takeMaxBytes > 0 ? v.takeMaxBytes : DEFAULT_ENSEMBLE_LIMITS.takeMaxBytes,
      takeMaxMs: typeof v.takeMaxMs === "number" && v.takeMaxMs > 0 ? v.takeMaxMs : DEFAULT_ENSEMBLE_LIMITS.takeMaxMs,
      projectMaxBytes: typeof v.projectMaxBytes === "number" && v.projectMaxBytes > 0 ? v.projectMaxBytes : DEFAULT_ENSEMBLE_LIMITS.projectMaxBytes,
      userMaxBytes: typeof v.userMaxBytes === "number" && v.userMaxBytes > 0 ? v.userMaxBytes : DEFAULT_ENSEMBLE_LIMITS.userMaxBytes,
    };
  } catch {
    return DEFAULT_ENSEMBLE_LIMITS;
  }
}

export type EnsembleAccess = {
  projectId: string;
  ownerId: string;
  role: EnsembleRole;
  status: string;
  allowMinors: boolean;
  classId: string | null;
  projectStatus: "open" | "locked" | "archived";
  visibility: "private" | "members" | "link";
};

/**
 * Kiểm tra quyền thành viên dự án hòa tấu ở server.
 * Người ngoài dự án luôn nhận null → API trả 404 (stealth).
 */
export async function getEnsembleAccess(projectId: string, userId: string): Promise<EnsembleAccess | null> {
  const db = sql();
  const [proj] = await db<{
    id: string;
    owner_id: string;
    status: "open" | "locked" | "archived";
    visibility: "private" | "members" | "link";
    allow_minors: boolean;
    class_id: string | null;
  }[]>`
    SELECT id, owner_id, status, visibility, allow_minors, class_id
    FROM ensemble_projects WHERE id = ${projectId}`;
  if (!proj) return null;

  // Kiểm tra điều kiện an toàn cho học viên dưới 16 tuổi (áp dụng cả owner lẫn thành viên)
  const [prof] = await db<{ is_minor: boolean; guardian_status: string }[]>`
    SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${userId}`;
  if (prof?.is_minor) {
    if (!proj.allow_minors || !proj.class_id || prof.guardian_status !== "granted") {
      return null;
    }
    const [cls] = await db<{ teacher_id: string }[]>`SELECT teacher_id FROM classes WHERE id = ${proj.class_id} AND archived_at IS NULL`;
    if (!cls || !(await isApprovedTeacher(cls.teacher_id))) {
      return null;
    }
    const [cm] = await db<{ status: string }[]>`
      SELECT status FROM class_members WHERE class_id = ${proj.class_id} AND user_id = ${userId} AND status = 'active'`;
    if (!cm) return null;
  }

  if (proj.owner_id === userId) {
    return {
      projectId: proj.id,
      ownerId: proj.owner_id,
      role: "owner",
      status: proj.status,
      allowMinors: proj.allow_minors,
      classId: proj.class_id,
      projectStatus: proj.status,
      visibility: proj.visibility,
    };
  }

  const [mem] = await db<{ role: EnsembleRole; status: string }[]>`
    SELECT role, status FROM ensemble_members
    WHERE project_id = ${projectId} AND user_id = ${userId} AND status = 'active'`;
  if (!mem) return null;

  return {
    projectId: proj.id,
    ownerId: proj.owner_id,
    role: mem.role,
    status: mem.status,
    allowMinors: proj.allow_minors,
    classId: proj.class_id,
    projectStatus: proj.status,
    visibility: proj.visibility,
  };
}

export async function canMinorJoinProject(
  userId: string,
  proj: { allow_minors: boolean; class_id: string | null },
): Promise<{ ok: boolean; reason?: string }> {
  const db = sql();
  const [prof] = await db<{ is_minor: boolean; guardian_status: string }[]>`
    SELECT is_minor, guardian_status FROM profiles WHERE user_id = ${userId}`;
  if (!prof?.is_minor) return { ok: true };
  if (prof.guardian_status !== "granted") return { ok: false, reason: "guardian_consent_required" };
  if (!proj.allow_minors || !proj.class_id) return { ok: false, reason: "minors_not_allowed" };
  const [cls] = await db<{ teacher_id: string }[]>`SELECT teacher_id FROM classes WHERE id = ${proj.class_id}`;
  if (!cls || !(await isApprovedTeacher(cls.teacher_id))) return { ok: false, reason: "minors_not_allowed" };
  const [cm] = await db<{ status: string }[]>`
    SELECT status FROM class_members WHERE class_id = ${proj.class_id} AND user_id = ${userId} AND status = 'active'`;
  if (!cm) return { ok: false, reason: "not_in_project_class" };
  return { ok: true };
}

export function canEditMix(access: EnsembleAccess): boolean {
  return (access.role === "owner" || access.role === "editor") && access.projectStatus === "open";
}

export function canManageProject(access: EnsembleAccess): boolean {
  return access.role === "owner";
}

const STUN_SERVERS = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];

export async function isTurnConfigured(): Promise<boolean> {
  try {
    const [sp] = await sql()<{ enabled: boolean; config: { urls?: string | string[] } }[]>`
      SELECT enabled, config FROM service_providers WHERE kind = 'turn' AND enabled = true LIMIT 1`;
    if (!sp?.enabled || !sp.config?.urls) return false;
    const { getSecret } = await import("./secrets-db");
    const cred = await getSecret("TURN_CREDENTIAL");
    return cred.status === "ok" && Boolean(cred.value);
  } catch {
    return false;
  }
}

/**
 * Cấp thông tin đăng nhập TURN tạm thời theo chuẩn coturn `use-auth-secret` (HMAC-SHA1, hạn ≤ 10 phút).
 * Không bao giờ trả về secret gốc cho client.
 */
export async function getTurnIceServers(
  userId?: string,
  opts: { allowTurn?: boolean } = {},
): Promise<{ urls: string | string[]; username?: string; credential?: string }[]> {
  if (!opts.allowTurn || !userId) return STUN_SERVERS;
  try {
    const [sp] = await sql()<{ enabled: boolean; config: { urls?: string | string[]; ttlSeconds?: number } }[]>`
      SELECT enabled, config FROM service_providers WHERE kind = 'turn' AND enabled = true LIMIT 1`;
    if (!sp?.enabled || !sp.config?.urls) return STUN_SERVERS;
    const { getSecret } = await import("./secrets-db");
    const cred = await getSecret("TURN_CREDENTIAL");
    if (cred.status !== "ok" || !cred.value) return STUN_SERVERS;

    // Limit TTL to at most 10 minutes (600 seconds)
    const ttl = Math.max(60, Math.min(600, Number(sp.config.ttlSeconds ?? 600) | 0));
    const expiry = Math.floor(Date.now() / 1000) + ttl;
    const username = `${expiry}:${userId.slice(0, 32)}`;
    const ephemeralCred = createHmac("sha1", cred.value).update(username).digest("base64");

    return [
      ...STUN_SERVERS,
      {
        urls: sp.config.urls,
        username,
        credential: ephemeralCred,
      },
    ];
  } catch {
    return STUN_SERVERS;
  }
}
