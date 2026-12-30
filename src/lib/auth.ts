import "server-only";
import { errors, jwtVerify, SignJWT } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isStaffAdmin } from "./access";
import { isMaintenanceMode } from "./flags";
import { ensureProfile, SignupsClosedError } from "./progress";
import { isSessionRevoked } from "./revoked";

/**
 * Phiên đăng nhập VibeAuth: JWT HS256 riêng từng app (VIBEAUTH_JWT_SECRET / ISSUER / AUDIENCE do Vigebit cấp).
 * Token lưu trong cookie httpOnly; mỗi request đều xác thực lại. Danh tính duy nhất được tin là `sub`.
 */
export type SessionUser = { id: string; email: string | null; name: string | null; expiresAt: number; issuedAt: number };

export const MAX_SESSION_SECONDS = 7 * 24 * 3600;

export function sessionCookieName() {
  return process.env.NODE_ENV === "production" ? "__Host-violin_session" : "violin_session";
}

function cfg() {
  const secret = process.env.VIBEAUTH_JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Thiếu VIBEAUTH_JWT_SECRET");
  if (!process.env.VIBEAUTH_ISSUER || !process.env.VIBEAUTH_AUDIENCE) throw new Error("Thiếu VIBEAUTH_ISSUER/AUDIENCE");
  return { key: new TextEncoder().encode(secret), issuer: process.env.VIBEAUTH_ISSUER, audience: process.env.VIBEAUTH_AUDIENCE };
}

function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, 60);
  return s || null;
}

export async function verifyToken(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token || token.length > 4096) return null;
  const c = cfg();
  try {
    const { payload } = await jwtVerify(token, c.key, {
      algorithms: ["HS256"],
      issuer: c.issuer,
      audience: c.audience,
      requiredClaims: ["sub", "exp", "iat"],
      maxTokenAge: MAX_SESSION_SECONDS,
      clockTolerance: 30,
    });
    if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 200) return null;
    return {
      id: payload.sub,
      email: typeof payload.email === "string" ? payload.email : null,
      name: cleanName(payload.name),
      expiresAt: payload.exp!,
      issuedAt: payload.iat!,
    };
  } catch (e) {
    if (e instanceof errors.JOSEError) return null;
    throw e;
  }
}

/** Phiên do chính Violit cấp cho người đăng nhập bằng Apple: cùng loại với phiên của VibeAuth nên mọi nơi khác dùng như nhau. */
export async function issueToken(user: Pick<SessionUser, "id" | "email" | "name">): Promise<string> {
  const c = cfg();
  return new SignJWT({ ...(user.email && { email: user.email }), ...(user.name && { name: user.name }) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuer(c.issuer)
    .setAudience(c.audience)
    .setIssuedAt()
    .setExpirationTime(`${MAX_SESSION_SECONDS}s`)
    .sign(c.key);
}

/** Ứng dụng điện thoại gửi phiên trong tiêu đề Authorization thay cho cookie. Trang khác không tự gắn được tiêu đề này. */
export function bearerToken(h: Pick<Headers, "get">): string | null {
  return /^Bearer (\S+)$/i.exec(h.get("authorization") ?? "")?.[1] ?? null;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  // Có Authorization thì chỉ tin nó, không lùi về cookie: guard bỏ kiểm cùng origin cho các yêu cầu này
  const user = await verifyToken(bearerToken(await headers()) ?? (await cookies()).get(sessionCookieName())?.value);
  // Tài khoản đã xóa: phiên cũ coi như chưa đăng nhập, để không tự dựng lại hồ sơ
  if (user && (await isSessionRevoked(user.id, user.issuedAt))) return null;
  return user;
}

/** Guard cho mọi trang học viên. Mỗi trang đều gọi, nên chuyển trang trong app cũng bị chặn ngay. */
export async function requireUser(): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  const p = await ensureProfile(u.id, u.email, u.name).catch((e) => {
    if (e instanceof SignupsClosedError) return null;
    throw e;
  });
  if (!p) redirect("/login?logged_out=1");
  if (p.suspended_at) redirect("/suspended");
  if ((await isMaintenanceMode()).on && !isStaffAdmin(p)) redirect("/maintenance");
  return u;
}

export function sessionCookieOptions(expiresAt: number) {
  const maxAge = Math.max(0, Math.min(expiresAt - Math.floor(Date.now() / 1000), MAX_SESSION_SECONDS));
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge };
}

/** Chống CSRF: chỉ nhận request ghi cùng origin. */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (origin) {
    const host = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0].trim();
    if (!host) return false;
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return headers.get("sec-fetch-site") === "same-origin";
}

export function displayName(u: { name: string | null; email: string | null }, profileName?: string | null) {
  return profileName?.trim() || u.name || u.email?.split("@")[0] || "Học viên";
}
