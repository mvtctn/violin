import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { maskEmail, requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { invalidateProfileCache } from "@/lib/progress";
import { deleteUserAccountTx } from "@/lib/delete-account";
import { cleanText } from "@/lib/invite";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "users:read", { write: false });
  if (s instanceof Response) return s;

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const roleFilter = url.searchParams.get("role") ?? "";
  const minorOnly = url.searchParams.get("minor") === "1";
  const suspendedOnly = url.searchParams.get("suspended") === "1";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) | 0);
  const limit = 25;
  const offset = (page - 1) * limit;

  const db = sql();
  const rows = await db<{
    user_id: string;
    email: string | null;
    display_name: string;
    handle: string | null;
    role: string;
    admin_role: string | null;
    is_minor: boolean;
    guardian_status: string;
    xp: number;
    total_minutes: number;
    suspended_at: string | null;
    suspended_reason: string | null;
    created_at: string;
    last_practice_date: string | null;
    plan: string | null;
  }[]>`
    SELECT
      p.user_id, p.email, p.display_name, p.handle, p.role, p.admin_role,
      p.is_minor, p.guardian_status, p.xp, p.total_minutes,
      p.suspended_at::text, p.suspended_reason, p.created_at::text,
      to_char(p.last_practice_date, 'YYYY-MM-DD') AS last_practice_date,
      (SELECT e.plan FROM entitlements e WHERE e.user_id = p.user_id AND (e.expires_at IS NULL OR e.expires_at > now()) ORDER BY e.expires_at DESC NULLS FIRST LIMIT 1) AS plan
    FROM profiles p
    WHERE p.user_id <> '__deleted_user__'
      AND (${q} = '' OR lower(p.display_name) LIKE ${"%" + q + "%"} OR lower(COALESCE(p.handle, '')) LIKE ${"%" + q + "%"} OR lower(p.user_id) = ${q} OR lower(COALESCE(p.email, '')) LIKE ${q + "%"})
      AND (${roleFilter} = '' OR p.role = ${roleFilter})
      AND (NOT ${minorOnly} OR p.is_minor = true)
      AND (NOT ${suspendedOnly} OR p.suspended_at IS NOT NULL)
    ORDER BY p.created_at DESC
    LIMIT ${limit} OFFSET ${offset}`;

  const [{ total }] = await db<{ total: number }[]>`SELECT count(*)::int AS total FROM profiles WHERE user_id <> '__deleted_user__'`;

  return json({
    page,
    limit,
    total,
    items: rows.map((r) => ({ ...r, email: maskEmail(r.email) })),
  });
}

const actSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("revealEmail"), userId: z.string().min(1) }),
  z.object({ action: z.literal("suspend"), userId: z.string().min(1), reason: z.string().trim().min(3).max(240), confirm: z.string() }),
  z.object({ action: z.literal("unsuspend"), userId: z.string().min(1) }),
  z.object({ action: z.literal("setRole"), userId: z.string().min(1), role: z.enum(["student", "teacher"]) }),
  z.object({ action: z.literal("setAdminRole"), userId: z.string().min(1), adminRole: z.enum(["owner", "admin", "support", "finance"]).nullable(), confirm: z.string() }),
  z.object({ action: z.literal("grantPlan"), userId: z.string().min(1), plan: z.enum(["free", "premium"]), expiresAt: z.string().datetime().nullable().optional(), reason: z.string().min(3).max(200) }),
  z.object({ action: z.literal("resetOnboarding"), userId: z.string().min(1) }),
  z.object({ action: z.literal("deleteUser"), userId: z.string().min(1), confirmEmail: z.string().trim() }),
]);

export async function POST(req: Request) {
  const parsed = actSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  const isSensitive = ["suspend", "setAdminRole", "deleteUser"].includes(d.action);
  const perm =
    d.action === "setAdminRole"
      ? "roles:manage"
      : d.action === "deleteUser"
        ? "users:delete"
        : d.action === "revealEmail"
          ? "users:read"
          : "users:write";

  const s = await requireAdminApi(req, perm, { write: true, fresh: isSensitive });
  if (s instanceof Response) return s;

  const db = sql();
  const [target] = await db<{ user_id: string; email: string | null; admin_role: string | null; role: string }[]>`
    SELECT user_id, email, admin_role, role FROM profiles WHERE user_id = ${d.userId}`;
  if (!target) return json({ error: "not_found" }, 404);

  if (d.action === "revealEmail") {
    if (s.role === "support") return json({ error: "not_found" }, 404);
    await writeAdminAudit(s.user.id, "user_email_revealed", d.userId, {}, req);
    return json({ ok: true, email: target.email });
  }

  // Only owner may suspend, unsuspend, or delete any account with an admin_role.
  if (["suspend", "unsuspend", "deleteUser"].includes(d.action) && target.admin_role && s.role !== "owner") {
    return json({ error: "not_found" }, 404);
  }

  if (d.action === "suspend") {
    if (d.userId === s.user.id) return json({ error: "cannot_suspend_self" }, 409);
    if (d.confirm !== "XÁC NHẬN" && d.confirm !== "CONFIRM") return json({ error: "confirm_mismatch" }, 400);
    await db`UPDATE profiles SET suspended_at = now(), suspended_reason = ${cleanText(d.reason, 240)} WHERE user_id = ${d.userId}`;
    invalidateProfileCache(d.userId);
    await writeAdminAudit(s.user.id, "user_suspended", d.userId, { reason: d.reason }, req);
    return json({ ok: true });
  }

  if (d.action === "unsuspend") {
    await db`UPDATE profiles SET suspended_at = NULL, suspended_reason = NULL WHERE user_id = ${d.userId}`;
    invalidateProfileCache(d.userId);
    await writeAdminAudit(s.user.id, "user_unsuspended", d.userId, {}, req);
    return json({ ok: true });
  }

  if (d.action === "setRole") {
    await db`UPDATE profiles SET role = ${d.role} WHERE user_id = ${d.userId}`;
    invalidateProfileCache(d.userId);
    await writeAdminAudit(s.user.id, "user_role_changed", d.userId, { before: target.role, after: d.role }, req);
    return json({ ok: true });
  }

  if (d.action === "setAdminRole") {
    if (d.confirm !== "XÁC NHẬN" && d.confirm !== "CONFIRM") return json({ error: "confirm_mismatch" }, 400);
    if (target.admin_role === "owner" && d.adminRole !== "owner") {
      const [{ cnt }] = await db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM profiles WHERE admin_role = 'owner'`;
      if (cnt <= 1) return json({ error: "cannot_remove_last_owner" }, 409);
    }
    await db`UPDATE profiles SET admin_role = ${d.adminRole}, is_admin = ${d.adminRole !== null} WHERE user_id = ${d.userId}`;
    invalidateProfileCache(d.userId);
    await writeAdminAudit(s.user.id, "admin_role_changed", d.userId, { before: target.admin_role, after: d.adminRole }, req);
    return json({ ok: true });
  }

  if (d.action === "grantPlan") {
    await db`
      INSERT INTO entitlements (user_id, plan, expires_at)
      VALUES (${d.userId}, ${d.plan}, ${d.expiresAt ? new Date(d.expiresAt).toISOString() : null}::timestamptz)
      ON CONFLICT (user_id) DO UPDATE SET plan = EXCLUDED.plan, expires_at = EXCLUDED.expires_at`;
    await writeAdminAudit(s.user.id, "user_plan_granted", d.userId, { plan: d.plan, expiresAt: d.expiresAt ?? null, reason: d.reason }, req);
    return json({ ok: true });
  }

  if (d.action === "resetOnboarding") {
    await db`UPDATE profiles SET onboarded = false WHERE user_id = ${d.userId}`;
    invalidateProfileCache(d.userId);
    await writeAdminAudit(s.user.id, "user_onboarding_reset", d.userId, {}, req);
    return json({ ok: true });
  }

  if (d.action === "deleteUser") {
    if (!target.email || d.confirmEmail.toLowerCase() !== target.email.toLowerCase()) {
      return json({ error: "confirm_mismatch" }, 400);
    }
    if (target.admin_role === "owner") return json({ error: "cannot_delete_owner" }, 409);
    await deleteUserAccountTx(d.userId);
    await writeAdminAudit(s.user.id, "user_deleted", d.userId, {}, req);
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
