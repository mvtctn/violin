import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "./seo";

function sign(userId: string): string {
  const key = process.env.VIBEAUTH_JWT_SECRET;
  if (!key) throw new Error("Thiếu VIBEAUTH_JWT_SECRET");
  return createHmac("sha256", key).update(`unsubscribe:${userId}`).digest("hex").slice(0, 40);
}

/** Liên kết từ chối nhận email, dùng được mà không cần đăng nhập. */
export function unsubscribeUrl(userId: string): string {
  return `${SITE_URL}/api/email/unsubscribe?${new URLSearchParams({ u: userId, s: sign(userId) })}`;
}

export function verifyUnsubscribe(userId: string, sig: string): boolean {
  const a = Buffer.from(sign(userId));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}
