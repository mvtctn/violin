import { NextResponse, type NextRequest } from "next/server";

/** `?lang=en|vi` → ghi nhớ ngôn ngữ (cookie) và báo cho trang render đúng ngôn ngữ ngay lần này (URL hreflang cho SEO). */
export function proxy(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get("lang");
  if (lang !== "en" && lang !== "vi") return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.set("x-lang", lang);
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set("lang", lang, { path: "/", maxAge: 31536000, sameSite: "lax" });
  return res;
}

export const config = {
  matcher: [{ source: "/((?!api|_next|icons|sw.js|.*\\.).*)", has: [{ type: "query", key: "lang" }] }],
};
