import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";

/**
 * Mã đăng nhập dùng một lần cho ứng dụng điện thoại (PKCE).
 * Trang web đã đăng nhập phát mã, ứng dụng đổi mã lấy phiên. Mã được mã hóa và chỉ sống 60 giây, nên không cần bảng riêng.
 */
const TTL = 60;
const g = globalThis as unknown as { __violinUsedAppCodes?: Map<string, number> };
const used = () => (g.__violinUsedAppCodes ??= new Map());

function key() {
  const secret = process.env.VIBEAUTH_JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Thiếu VIBEAUTH_JWT_SECRET");
  return createHash("sha256").update(`violit-app-code:${secret}`).digest();
}

export const isChallenge = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{43}$/.test(v);
export const isState = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(v);

export function sealAppCode(token: string, challenge: string): Promise<string> {
  return new EncryptJWT({ token, challenge })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${TTL}s`)
    .encrypt(key());
}

/** Trả lại phiên khi mã còn hạn, chưa dùng và đúng bí mật mà ứng dụng tạo lúc bắt đầu. */
export async function openAppCode(code: string, verifier: string): Promise<string | null> {
  const k = key();
  const data = await jwtDecrypt(code, k, { keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"], requiredClaims: ["exp", "jti"] }).catch(() => null);
  if (!data) return null;
  const { token, challenge, jti } = data.payload;
  if (typeof token !== "string" || typeof challenge !== "string" || !jti) return null;
  const now = Date.now();
  for (const [id, until] of used()) if (until < now) used().delete(id);
  if (used().has(jti)) return null;
  const mine = createHash("sha256").update(verifier).digest("base64url");
  if (mine.length !== challenge.length || !timingSafeEqual(Buffer.from(mine), Buffer.from(challenge))) return null;
  used().set(jti, now + (TTL + 5) * 1000);
  return token;
}
