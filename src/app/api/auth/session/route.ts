import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin, sessionCookieName, sessionCookieOptions, verifyToken } from "@/lib/auth";
import { SignupsClosedError } from "@/lib/progress";
import { isSessionRevoked } from "@/lib/revoked";
import { appleTwin, openProfile, setSession } from "@/lib/sign-in";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const body = z.object({ token: z.string().min(1).max(4096) });

/** Đổi JWT VibeAuth thành cookie phiên httpOnly của app. */
export async function POST(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const rl = checkRateLimit(`auth:${getClientIp(req)}`, 30, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  let token = parsed.data.token;
  let user = await verifyToken(token);
  if (!user) return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  const twin = await appleTwin(user).catch(() => null);
  if (twin) ({ user, token } = twin);
  if (await isSessionRevoked(user.id, user.issuedAt)) return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  let opened: Awaited<ReturnType<typeof openProfile>> = { created: false, savedLang: null };
  try {
    opened = await openProfile(user);
  } catch (e) {
    if (e instanceof SignupsClosedError) return NextResponse.json({ error: "signups_closed" }, { status: 403 });
    console.error("[auth] tạo profile lỗi:", e instanceof Error ? e.message : e);
  }
  const res = NextResponse.json({ ok: true, created: opened.created });
  await setSession(res, token, user.expiresAt, opened.savedLang);
  return res;
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookieName(), "", { ...sessionCookieOptions(0), maxAge: 0 });
  return res;
}
