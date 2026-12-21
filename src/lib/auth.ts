import "server-only";
import { errors, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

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

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  return verifyToken(jar.get(sessionCookieName())?.value);
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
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
