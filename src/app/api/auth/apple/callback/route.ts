import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appleName, exchangeCode, flowCookieName, flowCookieOptions, getAppleConfig, openFlow, sealRefresh } from "@/lib/apple-auth";
import { issueToken, verifyToken } from "@/lib/auth";
import { SignupsClosedError } from "@/lib/progress";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/seo";
import { linkApple, openProfile, resolveApple, setSession } from "@/lib/sign-in";

export const dynamic = "force-dynamic";

function go(path: string) {
  const res = new NextResponse(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });
  res.cookies.set(flowCookieName(), "", flowCookieOptions(0));
  return res;
}

/** Apple gửi kết quả về đây bằng POST từ trang của họ. Chống giả mạo bằng `state` trong cookie mã hóa, không phải bằng kiểm cùng origin. */
export async function POST(req: Request) {
  const rl = checkRateLimit(`auth:${getClientIp(req)}`, 30, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);
  const form = await req.formData().catch(() => null);
  const flow = await openFlow((await cookies()).get(flowCookieName())?.value, form?.get("state"));
  const back = (why: "failed" | "closed" | null) => {
    const q = new URLSearchParams();
    if (why) q.set("apple", why);
    if (flow?.next) q.set("next", flow.next);
    return go(`/login${q.size ? `?${q}` : ""}`);
  };
  if (!form || !flow) return back("failed");
  if (form.get("error") === "user_cancelled_authorize") return back(null);
  const code = form.get("code");
  if (typeof code !== "string" || !code || code.length > 2000) return back("failed");
  try {
    const cfg = await getAppleConfig();
    const got = cfg && (await exchangeCode(cfg, code, `${SITE_URL}/api/auth/apple/callback`, flow.nonce));
    if (!got) return back("failed");
    const person = await resolveApple(got.user, appleName(form.get("user")));
    const { savedLang } = await openProfile(person);
    await linkApple(got.user.sub, person.id, got.refreshToken && (await sealRefresh(got.refreshToken)));
    const token = await issueToken(person);
    const user = await verifyToken(token);
    if (!user) return back("failed");
    const res = go(flow.next ?? "/dashboard");
    await setSession(res, token, user.expiresAt, savedLang);
    return res;
  } catch (e) {
    if (e instanceof SignupsClosedError) return back("closed");
    console.error("[apple] đăng nhập lỗi:", e instanceof Error ? e.message : e);
    return back("failed");
  }
}
