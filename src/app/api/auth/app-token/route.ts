import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { openAppCode } from "@/lib/app-code";
import { verifyToken } from "@/lib/auth";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { isSessionRevoked } from "@/lib/revoked";

const body = z.object({ code: z.string().min(1).max(8000), verifier: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/) });

/** Ứng dụng điện thoại đổi mã một lần lấy phiên. Không dùng cookie nên không cần kiểm cùng origin. */
export async function POST(req: Request) {
  const rl = checkRateLimit(`app-token:${getClientIp(req)}`, 20, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const token = await openAppCode(parsed.data.code, parsed.data.verifier);
  const user = await verifyToken(token);
  if (!token || !user || (await isSessionRevoked(user.id, user.issuedAt))) return json({ error: "invalid_code" }, 401);
  return json({ token, expiresAt: user.expiresAt });
}
