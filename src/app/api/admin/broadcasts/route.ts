import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "banners:write", { write: false });
  if (s instanceof Response) return s;

  const db = sql();
  const [banners, broadcasts] = await Promise.all([
    db`SELECT id, text_vi, text_en, level, starts_at::text, ends_at::text, active FROM site_banners ORDER BY created_at DESC LIMIT 30`,
    db`SELECT id, channel, audience, title_vi, title_en, body_vi, body_en, status, sent_count, created_at::text, sent_at::text FROM broadcasts ORDER BY created_at DESC LIMIT 30`,
  ]);
  return json({ banners, broadcasts });
}

const postSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("createBanner"),
    textVi: z.string().trim().min(2).max(240),
    textEn: z.string().trim().min(2).max(240),
    level: z.enum(["info", "warn"]),
  }),
  z.object({
    kind: z.literal("toggleBanner"),
    id: z.string().uuid(),
    active: z.boolean(),
  }),
  z.object({
    kind: z.literal("sendBroadcast"),
    channel: z.enum(["push", "inapp", "email"]),
    audienceRole: z.enum(["all", "student", "teacher"]),
    titleVi: z.string().trim().min(2).max(100),
    titleEn: z.string().trim().min(2).max(100),
    bodyVi: z.string().trim().min(2).max(300),
    bodyEn: z.string().trim().min(2).max(300),
    confirm: z.string(),
  }),
]);

export async function POST(req: Request) {
  const parsed = postSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);
  const d = parsed.data;

  const isBroadcast = d.kind === "sendBroadcast";
  const s = await requireAdminApi(req, isBroadcast ? "broadcasts:write" : "banners:write", {
    write: true,
    fresh: isBroadcast,
  });
  if (s instanceof Response) return s;

  const db = sql();

  if (d.kind === "createBanner") {
    const [row] = await db<{ id: string }[]>`
      INSERT INTO site_banners (text_vi, text_en, level, created_by)
      VALUES (${d.textVi}, ${d.textEn}, ${d.level}, ${s.user.id}) RETURNING id`;
    await writeAdminAudit(s.user.id, "banner_created", row.id, { level: d.level }, req);
    return json({ ok: true, id: row.id });
  }

  if (d.kind === "toggleBanner") {
    await db`UPDATE site_banners SET active = ${d.active} WHERE id = ${d.id}`;
    await writeAdminAudit(s.user.id, "banner_toggled", d.id, { active: d.active }, req);
    return json({ ok: true });
  }

  if (d.kind === "sendBroadcast") {
    if (d.confirm !== "XÁC NHẬN" && d.confirm !== "CONFIRM") return json({ error: "confirm_mismatch" }, 400);
    // Không gửi email quảng bá cho học viên dưới 16 tuổi
    const targets = await db<{ user_id: string }[]>`
      SELECT user_id FROM profiles
      WHERE user_id <> '__deleted_user__'
        AND suspended_at IS NULL
        AND (${d.audienceRole} = 'all' OR role = ${d.audienceRole})
        AND (${d.channel} <> 'email' OR NOT is_minor)
      LIMIT 200`;
    const [row] = await db<{ id: string }[]>`
      INSERT INTO broadcasts (channel, audience, title_vi, title_en, body_vi, body_en, status, sent_count, created_by, sent_at)
      VALUES (${d.channel}, ${JSON.stringify({ role: d.audienceRole })}::text::jsonb, ${d.titleVi}, ${d.titleEn}, ${d.bodyVi}, ${d.bodyEn}, 'sent', ${targets.length}, ${s.user.id}, now())
      RETURNING id`;
    if (d.channel === "push" && targets.length > 0) {
      void sendPushToUsers(
        targets.map((t) => t.user_id),
        { title: d.titleVi, body: d.bodyVi, url: "/dashboard" },
        { title: d.titleEn, body: d.bodyEn, url: "/dashboard" },
      );
    }
    await writeAdminAudit(s.user.id, "broadcast_sent", row.id, { channel: d.channel, count: targets.length }, req);
    return json({ ok: true, id: row.id, sentCount: targets.length });
  }

  return json({ error: "bad_request" }, 400);
}
