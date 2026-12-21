import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { makeInviteCode } from "@/lib/invite";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "plans:read", { write: false });
  if (s instanceof Response) return s;

  const db = sql();
  const [plans, history, coupons] = await Promise.all([
    db`SELECT id, code, name_vi, name_en, desc_vi, desc_en, price_vnd, price_usd_cents, interval, trial_days, active, sort_order, features, limits FROM plans ORDER BY sort_order ASC, code ASC`,
    db`
      SELECT h.id, h.plan_id, p.code AS plan_code, h.old_price_vnd, h.new_price_vnd, h.old_price_usd_cents, h.new_price_usd_cents, h.reason, h.changed_at::text,
        COALESCE(NULLIF(trim(pr.display_name), ''), 'Admin') AS actor_name
      FROM plan_price_history h
      JOIN plans p ON p.id = h.plan_id
      LEFT JOIN profiles pr ON pr.user_id = h.changed_by
      ORDER BY h.changed_at DESC LIMIT 50`,
    db`SELECT id, code, percent_off, amount_off_vnd, max_redemptions, redeemed_count, valid_from::text, valid_to::text, plan_codes, active FROM coupons ORDER BY created_at DESC LIMIT 50`,
  ]);
  return json({ plans, history, coupons });
}

const postSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("updatePrice"),
    planId: z.string().uuid(),
    priceVnd: z.number().int().min(0).max(50_000_000),
    priceUsdCents: z.number().int().min(0).max(500_000),
    reason: z.string().trim().min(3).max(200),
    confirm: z.string(),
  }),
  z.object({
    kind: z.literal("togglePlan"),
    planId: z.string().uuid(),
    active: z.boolean(),
  }),
  z.object({
    kind: z.literal("createCoupon"),
    code: z.string().trim().max(24).optional(),
    percentOff: z.number().int().min(1).max(100).nullable().optional(),
    amountOffVnd: z.number().int().min(1000).nullable().optional(),
    maxRedemptions: z.number().int().min(1).nullable().optional(),
    planCodes: z.array(z.string().max(24)).optional(),
  }),
  z.object({
    kind: z.literal("toggleCoupon"),
    couponId: z.string().uuid(),
    active: z.boolean(),
  }),
]);

export async function POST(req: Request) {
  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  const isPrice = d.kind === "updatePrice";
  const perm = d.kind === "createCoupon" || d.kind === "toggleCoupon" ? "coupons:write" : "plans:write";
  const s = await requireAdminApi(req, perm, { write: true, fresh: isPrice });
  if (s instanceof Response) return s;

  const db = sql();

  if (d.kind === "updatePrice") {
    if (d.confirm !== "XÁC NHẬN" && d.confirm !== "CONFIRM") return json({ error: "confirm_mismatch" }, 400);
    const [cur] = await db<{ id: string; code: string; price_vnd: number; price_usd_cents: number }[]>`
      SELECT id, code, price_vnd, price_usd_cents FROM plans WHERE id = ${d.planId}`;
    if (!cur) return json({ error: "not_found" }, 404);
    await db.begin(async (tx) => {
      await tx`UPDATE plans SET price_vnd = ${d.priceVnd}, price_usd_cents = ${d.priceUsdCents}, updated_at = now() WHERE id = ${cur.id}`;
      await tx`
        INSERT INTO plan_price_history (plan_id, old_price_vnd, new_price_vnd, old_price_usd_cents, new_price_usd_cents, reason, changed_by)
        VALUES (${cur.id}, ${cur.price_vnd}, ${d.priceVnd}, ${cur.price_usd_cents}, ${d.priceUsdCents}, ${d.reason}, ${s.user.id})`;
    });
    await writeAdminAudit(s.user.id, "plan_price_changed", cur.code, { before: cur.price_vnd, after: d.priceVnd, reason: d.reason }, req);
    return json({ ok: true });
  }

  if (d.kind === "togglePlan") {
    await db`UPDATE plans SET active = ${d.active}, updated_at = now() WHERE id = ${d.planId}`;
    await writeAdminAudit(s.user.id, "plan_toggled", d.planId, { active: d.active }, req);
    return json({ ok: true });
  }

  if (d.kind === "createCoupon") {
    const code = (d.code?.trim() || `VL-${makeInviteCode(6)}`).toUpperCase();
    const [row] = await db<{ id: string; code: string }[]>`
      INSERT INTO coupons (code, percent_off, amount_off_vnd, max_redemptions, plan_codes, created_by)
      VALUES (${code}, ${d.percentOff ?? null}, ${d.amountOffVnd ?? null}, ${d.maxRedemptions ?? null}, ${d.planCodes ?? []}, ${s.user.id})
      RETURNING id, code`;
    await writeAdminAudit(s.user.id, "coupon_created", row.code, { percentOff: d.percentOff ?? null, amountOffVnd: d.amountOffVnd ?? null }, req);
    return json({ ok: true, id: row.id, code: row.code });
  }

  if (d.kind === "toggleCoupon") {
    await db`UPDATE coupons SET active = ${d.active} WHERE id = ${d.couponId}`;
    await writeAdminAudit(s.user.id, "coupon_toggled", d.couponId, { active: d.active }, req);
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
