import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin, issueToken, verifyToken } from "@/lib/auth";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { openProfile, setSession } from "@/lib/sign-in";

export const dynamic = "force-dynamic";

const body = z.object({ code: z.string().trim().min(1).max(100) });
const MIN_CODE = 10;
const hash = (s: string) => createHash("sha256").update(s).digest();

/** Đăng nhập tài khoản duyệt ứng dụng (xem lib/review-login). Chưa đặt mã thì coi như không có đường này. */
export async function POST(req: Request) {
  const secret = process.env.REVIEW_LOGIN_CODE?.trim() ?? "";
  if (secret.length < MIN_CODE) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // Đếm chung cho mọi địa chỉ mạng, vì chỉ có một tài khoản để dò
  const rl = checkRateLimit("review-login", 20, 10 * 60_000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (!timingSafeEqual(hash(parsed.data.code), hash(secret))) return NextResponse.json({ error: "invalid_code" }, { status: 401 });
  const user = { id: "app_review", email: null, name: "App Review" };
  const token = await issueToken(user);
  const session = await verifyToken(token);
  if (!session) return NextResponse.json({ error: "server_error" }, { status: 500 });
  await openProfile(user);
  const res = NextResponse.json({ ok: true });
  await setSession(res, token, session.expiresAt, null);
  return res;
}
