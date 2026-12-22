import { after } from "next/server";
import { z } from "zod";
import { json, readJson } from "@/lib/api";
import { requireAdminApi, writeAdminAudit } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { channelProblem, countRecipients, deliverBroadcast } from "@/lib/broadcast";
import { invalidateNotices } from "@/lib/notices";

/** Gửi sau khi đã trả lời quản trị viên; quá thời gian này hoặc máy chủ dừng thì cron chạy tiếp. */
const DELIVER_MS = 30 * 60_000;

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireAdminApi(req, "banners:write", { write: false });
  if (s instanceof Response) return s;

  const db = sql();
  const [banners, broadcasts] = await Promise.all([
    db`SELECT id, text_vi, text_en, level, starts_at::text, ends_at::text, active FROM site_banners ORDER BY created_at DESC LIMIT 30`,
    db`SELECT id, channel, audience, title_vi, title_en, body_vi, body_en, status, sent_count, failed_count, target_count, created_at::text, sent_at::text FROM broadcasts ORDER BY created_at DESC LIMIT 30`,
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
  z.object({ kind: z.literal("resumeBroadcast"), id: z.string().uuid() }),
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

  const isBroadcast = d.kind === "sendBroadcast" || d.kind === "resumeBroadcast";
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
    invalidateNotices();
    await writeAdminAudit(s.user.id, "banner_created", row.id, { level: d.level }, req);
    return json({ ok: true, id: row.id });
  }

  if (d.kind === "toggleBanner") {
    await db`UPDATE site_banners SET active = ${d.active} WHERE id = ${d.id}`;
    invalidateNotices();
    await writeAdminAudit(s.user.id, "banner_toggled", d.id, { active: d.active }, req);
    return json({ ok: true });
  }

  if (d.kind === "sendBroadcast") {
    if (d.confirm !== "XÁC NHẬN" && d.confirm !== "CONFIRM") return json({ error: "confirm_mismatch" }, 400);
    const problem = await channelProblem(d.channel);
    if (problem) return json({ error: problem }, 409);
    const target = await countRecipients(d.channel, d.audienceRole);
    if (target === 0) return json({ error: "no_recipients" }, 409);

    // Thông báo trong app hiện ngay khi người dùng mở trang, không phải gửi từng người
    const instant = d.channel === "inapp";
    const [row] = await db<{ id: string }[]>`
      INSERT INTO broadcasts (channel, audience, title_vi, title_en, body_vi, body_en, status, target_count, sent_count, created_by, sent_at)
      VALUES (${d.channel}, ${JSON.stringify({ role: d.audienceRole })}::text::jsonb, ${d.titleVi}, ${d.titleEn}, ${d.bodyVi}, ${d.bodyEn},
        ${instant ? "sent" : "sending"}, ${target}, ${instant ? target : 0}, ${s.user.id}, ${instant ? new Date().toISOString() : null}::timestamptz)
      RETURNING id`;
    if (instant) invalidateNotices();
    else after(() => deliverBroadcast(row.id, DELIVER_MS));
    await writeAdminAudit(s.user.id, "broadcast_created", row.id, { channel: d.channel, target }, req);
    return json({ ok: true, id: row.id, status: instant ? "sent" : "sending", targetCount: target });
  }

  if (d.kind === "resumeBroadcast") {
    const [row] = await db<{ channel: "push" | "email" }[]>`SELECT channel FROM broadcasts WHERE id = ${d.id} AND status = 'failed'`;
    if (!row) return json({ error: "not_found" }, 404);
    const problem = await channelProblem(row.channel);
    if (problem) return json({ error: problem }, 409);
    await db`UPDATE broadcasts SET status = 'sending', locked_at = NULL WHERE id = ${d.id} AND status = 'failed'`;
    after(() => deliverBroadcast(d.id, DELIVER_MS));
    await writeAdminAudit(s.user.id, "broadcast_resumed", d.id, {}, req);
    return json({ ok: true });
  }

  return json({ error: "bad_request" }, 400);
}
