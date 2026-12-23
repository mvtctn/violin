import { NextResponse, type NextRequest } from "next/server";

/** Tên cookie phiên, khớp với `sessionCookieName()` trong lib/auth. Ở đây chỉ xem có cookie hay không, trang đích mới xác thực. */
const SESSION_COOKIES = ["__Host-violin_session", "violin_session"];

/**
 * - Khách mở `/ensemble` → `/nghe-nhac`, nơi nghe được toàn bộ kho nhạc mà không cần đăng nhập.
 *   Luôn là 307: trình duyệt nhớ 308 thì sau khi đăng nhập vẫn bị đẩy khỏi Phòng hòa tấu.
 * - Link cũ `?song=<mã bài>` → `/<mã bài>`.
 * - `?lang=en|vi` → ghi nhớ ngôn ngữ (cookie) và báo cho trang render đúng ngôn ngữ ngay lần này (URL hreflang cho SEO).
 */
export function proxy(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  const validLang = lang === "en" || lang === "vi";

  const path = request.nextUrl.pathname;
  const guestRoom = /^\/ensemble(\/|$)/.test(path) && !SESSION_COOKIES.some((c) => request.cookies.has(c));
  const oldSong = path === "/ensemble" || path === "/nghe-nhac" ? request.nextUrl.searchParams.get("song") : null;
  const song = oldSong && /^[a-z0-9-]+$/.test(oldSong) ? oldSong : null;

  let res: NextResponse;
  if (guestRoom || song) {
    const url = request.nextUrl.clone();
    if (guestRoom) url.pathname = path.replace("/ensemble", "/nghe-nhac");
    if (song) {
      url.pathname += `/${song}`;
      url.searchParams.delete("song");
    }
    res = NextResponse.redirect(url, guestRoom ? 307 : 308);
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
  matcher: ["/ensemble/:path*", "/nghe-nhac", { source: "/((?!api|_next|icons|sw.js|.*\\.).*)", has: [{ type: "query", key: "lang" }] }],
};
