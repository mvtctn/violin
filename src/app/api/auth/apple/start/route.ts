import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeUrl, flowCookieName, flowCookieOptions, getAppleConfig, sealFlow } from "@/lib/apple-auth";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { safeNext } from "@/lib/safe-next";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Bắt đầu đăng nhập bằng Apple. */
export async function GET(req: Request) {
  const rl = checkRateLimit(`auth:${getClientIp(req)}`, 30, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);
  const cfg = await getAppleConfig();
  if (!cfg) return new NextResponse(null, { status: 303, headers: { Location: "/login?apple=failed", "Cache-Control": "no-store" } });
  const random = () => randomBytes(24).toString("base64url");
  const flow = { state: random(), nonce: random(), next: safeNext(new URL(req.url).searchParams.get("next")) };
  const res = new NextResponse(null, { status: 303, headers: { Location: authorizeUrl(cfg, `${SITE_URL}/api/auth/apple/callback`, flow), "Cache-Control": "no-store" } });
  res.cookies.set(flowCookieName(), await sealFlow(flow), flowCookieOptions());
  return res;
}
