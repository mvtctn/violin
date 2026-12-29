import "server-only";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { LANG_COOKIE, getLang } from "@/i18n/server";
import { issueToken, sessionCookieName, sessionCookieOptions, verifyToken, type SessionUser } from "./auth";
import type { AppleUser } from "./apple-auth";
import { sql } from "./db";
import { buildWelcomeEmail } from "./email-templates";
import { sendMail } from "./mailer";
import { ensureProfile } from "./progress";

type Person = Pick<SessionUser, "id" | "email" | "name">;

/** Lần đầu thì tạo hồ sơ, ghi ngôn ngữ và gửi thư chào. Ném SignupsClosedError khi đang ngừng nhận người mới. */
export async function openProfile(user: Person): Promise<{ created: boolean; savedLang: string | null }> {
  const [known] = await sql()<{ user_id: string }[]>`SELECT user_id FROM profiles WHERE user_id = ${user.id} LIMIT 1`;
  const profile = await ensureProfile(user.id, user.email, user.name);
  if (known) return { created: false, savedLang: profile?.locale === "vi" || profile?.locale === "en" ? profile.locale : null };
  // Người mới: ghi lại ngôn ngữ đang xem để email sau này gửi đúng thứ tiếng
  const lang = await getLang();
  await sql()`UPDATE profiles SET locale = ${lang} WHERE user_id = ${user.id} AND locale IS NULL`;
  if (user.email) {
    void sendMail(buildWelcomeEmail({ to: user.email, name: profile?.display_name || user.name, en: lang === "en" }), { template: "welcome" });
  }
  return { created: true, savedLang: null };
}

export async function setSession(res: NextResponse, token: string, expiresAt: number, savedLang: string | null) {
  res.cookies.set(sessionCookieName(), token, sessionCookieOptions(expiresAt));
  // Máy chưa chọn ngôn ngữ thì theo lựa chọn đã lưu trong hồ sơ
  if (savedLang && !(await cookies()).has(LANG_COOKIE)) res.cookies.set(LANG_COOKIE, savedLang, { path: "/", maxAge: 31536000, sameSite: "lax" });
  res.headers.set("Cache-Control", "no-store");
}

/**
 * Người đã tạo tài khoản bằng Apple nay vào bằng Google hoặc mã email với cùng địa chỉ: đưa về đúng hồ sơ cũ.
 * Hai bên đều đã xác minh email nên ghép được. Trả về null khi không có gì để ghép.
 */
export async function appleTwin(user: SessionUser): Promise<{ user: SessionUser; token: string } | null> {
  if (!user.email) return null;
  const rows = await sql()<{ user_id: string }[]>`
    SELECT DISTINCT p.user_id FROM profiles p JOIN apple_accounts a ON a.user_id = p.user_id
    WHERE lower(p.email) = ${user.email.trim().toLowerCase()} AND p.user_id LIKE 'apple\\_%'
      AND NOT EXISTS (SELECT 1 FROM profiles mine WHERE mine.user_id = ${user.id})
    LIMIT 2`;
  if (rows.length !== 1) return null;
  const token = await issueToken({ ...user, id: rows[0].user_id });
  const twin = await verifyToken(token);
  return twin && { user: twin, token };
}

/** Tìm hồ sơ của người đăng nhập bằng Apple: đã nối từ trước, hoặc cùng email đã xác minh, hoặc hồ sơ mới. */
export async function resolveApple(a: AppleUser, name: string | null): Promise<Person> {
  const db = sql();
  const [linked] = await db<{ user_id: string; email: string | null }[]>`
    SELECT p.user_id, p.email FROM apple_accounts x JOIN profiles p ON p.user_id = x.user_id WHERE x.apple_sub = ${a.sub}`;
  if (linked) return { id: linked.user_id, email: linked.email ?? a.email, name };
  if (a.realEmail) {
    const same = await db<{ user_id: string; email: string }[]>`SELECT user_id, email FROM profiles WHERE lower(email) = ${a.email} LIMIT 2`;
    if (same.length === 1) return { id: same[0].user_id, email: same[0].email, name };
  }
  return { id: `apple_${a.sub}`, email: a.email, name };
}

export async function linkApple(sub: string, userId: string, sealedRefresh: string | null) {
  await sql()`
    INSERT INTO apple_accounts (apple_sub, user_id, refresh_token) VALUES (${sub}, ${userId}, ${sealedRefresh})
    ON CONFLICT (apple_sub) DO UPDATE SET refresh_token = COALESCE(EXCLUDED.refresh_token, apple_accounts.refresh_token), updated_at = now()`;
}
