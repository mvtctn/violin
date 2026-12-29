import "server-only";
import { NextResponse } from "next/server";
import { bearerToken, getCurrentUser, isSameOrigin, type SessionUser } from "./auth";
import { apiFeature, featureOnFor, isStaffAdmin } from "./access";
import { isMaintenanceMode } from "./flags";
import { ensureProfile, SignupsClosedError, type Profile } from "./progress";

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** Guard cho mọi API học viên: đăng nhập, khóa tài khoản, bảo trì, công tắc tính năng; route ghi thêm kiểm cùng origin. */
export async function guard(req: Request, opts: { write?: boolean } = { write: true }): Promise<SessionUser | Response> {
  if (opts.write !== false && !bearerToken(req.headers) && !isSameOrigin(req.headers)) return json({ error: "forbidden" }, 403);
  const user = await getCurrentUser();
  if (!user) return json({ error: "unauthorized" }, 401);
  let profile: Profile;
  try {
    profile = await ensureProfile(user.id, user.email, user.name);
  } catch (e) {
    if (e instanceof SignupsClosedError) return json({ error: "signups_closed" }, 403);
    throw e;
  }
  if (profile.suspended_at) return json({ error: "suspended" }, 403);
  if ((await isMaintenanceMode()).on && !isStaffAdmin(profile)) return json({ error: "maintenance" }, 503);
  const feature = apiFeature(new URL(req.url).pathname, req.method);
  if (feature && !(await featureOnFor(feature, profile))) return json({ error: "feature_disabled", feature }, 403);
  return user;
}

export async function readJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  return req.json().catch(() => null);
}
