import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser, isSameOrigin, type SessionUser } from "./auth";
import { ensureProfile } from "./progress";

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** Guard cho route ghi: cùng origin + đã đăng nhập. Trả user hoặc Response lỗi. */
export async function guard(req: Request, opts: { write?: boolean } = { write: true }): Promise<SessionUser | Response> {
  if (opts.write !== false && !isSameOrigin(req.headers)) return json({ error: "forbidden" }, 403);
  const user = await getCurrentUser();
  if (!user) return json({ error: "unauthorized" }, 401);
  const profile = await ensureProfile(user.id, user.email, user.name);
  if (profile.suspended_at) return json({ error: "suspended" }, 403);
  return user;
}

export async function readJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  return req.json().catch(() => null);
}
