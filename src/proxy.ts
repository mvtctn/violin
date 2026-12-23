import { NextResponse, type NextRequest } from "next/server";

/** Tên cookie phiên, khớp với `sessionCookieName()` trong lib/auth. Ở đây chỉ xem có cookie hay không, trang đích mới xác thực. */
const SESSION_COOKIES = ["__Host-violin_session", "violin_session"];

/**
 * - Khách mở `/ensemble` → `/nghe-nhac`, nơi nghe được toàn bộ kho nhạc mà không cần đăng nhập.
 * - `?lang=en|vi` → ghi nhớ ngôn ngữ (cookie) và báo cho trang render đúng ngôn ngữ ngay lần này (URL hreflang cho SEO).
 */
export function proxy(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  const validLang = lang === "en" || lang === "vi";

  let res: NextResponse;
  if (request.nextUrl.pathname === "/ensemble" && !SESSION_COOKIES.some((c) => request.cookies.has(c))) {
    const url = request.nextUrl.clone();
    url.pathname = "/nghe-nhac";
    res = NextResponse.redirect(url);
  } else if (validLang) {
    const headers = new Headers(request.headers);
    headers.set("x-lang", lang);
    res = NextResponse.next({ request: { headers } });
  } else {
    return NextResponse.next();
  }
  if (validLang) res.cookies.set("lang", lang, { path: "/", maxAge: 31536000, sameSite: "lax" });
  return res;
}

export const config = {
  matcher: ["/ensemble", { source: "/((?!api|_next|icons|sw.js|.*\\.).*)", has: [{ type: "query", key: "lang" }] }],
};
