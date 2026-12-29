import { NextResponse } from "next/server";
import { bearerToken, getCurrentUser, sessionCookieName, sessionCookieOptions } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

export const dynamic = "force-dynamic";

/** Ứng dụng điện thoại mở một trang web ngay bên trong nó: đổi tiêu đề Authorization thành cookie rồi chuyển tới trang đó. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = bearerToken(req.headers);
  const user = token ? await getCurrentUser() : null;
  const res = new NextResponse(null, { status: 303, headers: { Location: user ? (safeNext(url.searchParams.get("next")) ?? "/dashboard") : "/login", "Cache-Control": "no-store" } });
  if (token && user) res.cookies.set(sessionCookieName(), token, sessionCookieOptions(user.expiresAt));
  const lang = url.searchParams.get("lang");
  if (user && (lang === "en" || lang === "vi")) res.cookies.set("lang", lang, { path: "/", maxAge: 31536000, sameSite: "lax" });
  return res;
}
