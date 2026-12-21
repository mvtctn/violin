import "server-only";
import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { getCurrentUser, isSameOrigin, type SessionUser } from "./auth";
import { json } from "./api";
import { sql } from "./db";
import { redactSecrets } from "./secrets";

export type AdminRole = "owner" | "admin" | "support" | "finance";

export type AdminPerm =
  | "overview"
  | "users:read"
  | "users:write"
  | "users:delete"
  | "teachers:review"
  | "reports:handle"
  | "classes:read"
  | "classes:write"
  | "banners:write"
  | "broadcasts:write"
  | "services:read"
  | "services:write"
  | "flags:read"
  | "flags:write"
  | "plans:read"
  | "plans:write"
  | "coupons:write"
  | "secrets:manage"
  | "roles:manage"
  | "audit:read"
  | "audit:export"
  | "system:read";

const ROLE_PERMS: Record<AdminRole, Set<AdminPerm>> = {
  owner: new Set([
    "overview", "users:read", "users:write", "users:delete", "teachers:review",
    "reports:handle", "classes:read", "classes:write", "banners:write", "broadcasts:write",
    "services:read", "services:write", "flags:read", "flags:write",
    "plans:read", "plans:write", "coupons:write", "secrets:manage", "roles:manage",
    "audit:read", "audit:export", "system:read",
  ]),
  admin: new Set([
    "overview", "users:read", "users:write", "users:delete", "teachers:review",
    "reports:handle", "classes:read", "classes:write", "banners:write", "broadcasts:write",
    "services:read", "services:write", "flags:read", "flags:write",
    "plans:read", "plans:write", "coupons:write", "audit:read", "system:read",
  ]),
  support: new Set([
    "overview", "users:read", "teachers:review", "reports:handle", "classes:read", "audit:read",
  ]),
  finance: new Set([
    "overview", "plans:read", "plans:write", "coupons:write", "audit:read",
  ]),
};

export function hasPerm(role: AdminRole | null | undefined, perm: AdminPerm): boolean {
  if (!role) return false;
  return ROLE_PERMS[role]?.has(perm) ?? false;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email) return "—";
  const [local, domain] = email.split("@");
  if (!domain) return "•••";
  return `${(local ?? "").slice(0, 2)}***@${domain}`;
}

export function hashIp(req?: Request): string | null {
  if (!req) return null;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  if (!ip) return null;
  return createHash("sha256").update(ip).digest("hex").slice(0, 24);
}

export type AdminSession = { user: SessionUser; role: AdminRole };

/** Kiểm quyền admin cho Page Server Component: không đủ quyền thì trả notFound() (404). */
export async function requireAdminPage(perm: AdminPerm = "overview"): Promise<AdminSession> {
  const user = await getCurrentUser();
  if (!user) notFound();
  const [row] = await sql()<{ admin_role: AdminRole | null; is_admin: boolean; suspended_at: string | null }[]>`
    SELECT admin_role, is_admin, suspended_at::text FROM profiles WHERE user_id = ${user.id}`;
  if (!row || row.suspended_at) notFound();
  const role: AdminRole | null = row.admin_role ?? (row.is_admin ? "owner" : null);
  if (!role || !hasPerm(role, perm)) notFound();
  return { user, role };
}

/**
 * Kiểm quyền admin cho API Route:
 * - Chưa đăng nhập / không đủ quyền → trả 404 (ẩn sự tồn tại)
 * - Ghi dữ liệu → kiểm Origin cùng host + header `x-violit-admin: 1`
 * - Thao tác nhạy cảm (`fresh: true`) → JWT phải phát hành < 15 phút
 */
export async function requireAdminApi(
  req: Request,
  perm: AdminPerm,
  opts: { write?: boolean; fresh?: boolean } = {},
): Promise<AdminSession | Response> {
  const isWrite = opts.write ?? req.method !== "GET";
  if (isWrite) {
    if (!isSameOrigin(req.headers) || req.headers.get("x-violit-admin") !== "1") {
      return json({ error: "not_found" }, 404);
    }
  }
  const user = await getCurrentUser();
  if (!user) return json({ error: "not_found" }, 404);

  const [row] = await sql()<{ admin_role: AdminRole | null; is_admin: boolean; suspended_at: string | null }[]>`
    SELECT admin_role, is_admin, suspended_at::text FROM profiles WHERE user_id = ${user.id}`;
  if (!row || row.suspended_at) return json({ error: "not_found" }, 404);
  const role: AdminRole | null = row.admin_role ?? (row.is_admin ? "owner" : null);
  if (!role || !hasPerm(role, perm)) return json({ error: "not_found" }, 404);

  if (opts.fresh) {
    const ageSec = Math.floor(Date.now() / 1000) - user.issuedAt;
    if (ageSec > 15 * 60) {
      return json({ error: "reauth_required" }, 401);
    }
  }
  return { user, role };
}

/** Append-only audit log (tự động che bí mật). */
export async function writeAdminAudit(
  actorId: string,
  action: string,
  targetId: string | null,
  meta?: Record<string, unknown>,
  req?: Request,
) {
  try {
    const safeMeta = meta ? redactSecrets({ ...meta, ipHash: hashIp(req) }) : { ipHash: hashIp(req) };
    await sql()`
      INSERT INTO admin_audit (actor_id, action, target_id, meta)
      VALUES (${actorId}, ${action}, ${targetId}, ${JSON.stringify(safeMeta)}::text::jsonb)`;
  } catch {
    /* keep append-only safe */
  }
}
