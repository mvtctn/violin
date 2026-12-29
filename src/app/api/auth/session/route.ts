import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin, sessionCookieName, sessionCookieOptions, verifyToken } from "@/lib/auth";
import { ensureProfile, SignupsClosedError } from "@/lib/progress";
import { LANG_COOKIE, getLang } from "@/i18n/server";
import { isSessionRevoked } from "@/lib/revoked";
import { sql } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { buildWelcomeEmail } from "@/lib/email-templates";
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
  const user = await verifyToken(parsed.data.token);
  if (!user || (await isSessionRevoked(user.id, user.issuedAt))) return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  let created = false;
  let savedLang: string | null = null;
  try {
    const existing = await sql()<{ user_id: string }[]>`SELECT user_id FROM profiles WHERE user_id = ${user.id} LIMIT 1`;
    const isNew = existing.length === 0;
    const profile = await ensureProfile(user.id, user.email, user.name);
    created = isNew;
    // Người mới: ghi lại ngôn ngữ đang xem để email sau này gửi đúng thứ tiếng
    const lang = await getLang();
    if (isNew) await sql()`UPDATE profiles SET locale = ${lang} WHERE user_id = ${user.id} AND locale IS NULL`;
    else if (profile?.locale === "vi" || profile?.locale === "en") savedLang = profile.locale;
    if (isNew && user.email) {
      void sendMail(
        buildWelcomeEmail({ to: user.email, name: profile?.display_name || user.name, en: lang === "en" }),
        { template: "welcome" },
      );
    }
  } catch (e) {
    if (e instanceof SignupsClosedError) return NextResponse.json({ error: "signups_closed" }, { status: 403 });
    console.error("[auth] tạo profile lỗi:", e instanceof Error ? e.message : e);
  }
  const res = NextResponse.json({ ok: true, created });
  res.cookies.set(sessionCookieName(), parsed.data.token, sessionCookieOptions(user.expiresAt));
  // Máy chưa chọn ngôn ngữ thì theo lựa chọn đã lưu trong hồ sơ
  if (savedLang && !(await cookies()).has(LANG_COOKIE)) res.cookies.set(LANG_COOKIE, savedLang, { path: "/", maxAge: 31536000, sameSite: "lax" });
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req.headers)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookieName(), "", { ...sessionCookieOptions(0), maxAge: 0 });
  return res;
}
