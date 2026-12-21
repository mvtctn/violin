import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { guard, json, readJson } from "@/lib/api";
import { sql } from "@/lib/db";
import { cleanText } from "@/lib/invite";
import { isMailerConfigured, sendMail } from "@/lib/mailer";
import { SITE_URL } from "@/lib/seo";
import { escapeHtml } from "@/lib/escape-html";
import { PARENTAL_CONSENT_VERSION } from "@/content/legal/parental-consent";

export const dynamic = "force-dynamic";

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

function emailHint(email: string): string {
  const [local, domain] = email.split("@");
  const prefix = (local ?? "").slice(0, Math.min(2, local?.length ?? 0));
  return `${prefix}***@${domain ?? "..."}`;
}

const reqSchema = z.object({
  guardianEmail: z.string().trim().email().max(120),
  guardianName: z.string().trim().min(2).max(80),
});

export async function POST(req: Request) {
  const user = await guard(req);
  if (user instanceof Response) return user;
  const parsed = reqSchema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const db = sql();
  const [recentCnt] = await db<{ cnt: number }[]>`
    SELECT count(*)::int AS cnt
    FROM parental_consents
    WHERE child_user_id = ${user.id} AND requested_at >= CURRENT_DATE`;
  if ((recentCnt?.cnt ?? 0) >= 3) return json({ error: "rate_limited" }, 429);

  const token = randomBytes(32).toString("hex");
  const tokenHash = sha256(token);
  const gEmail = parsed.data.guardianEmail.toLowerCase();
  const gName = cleanText(parsed.data.guardianName, 80);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  const ipHash = ip ? sha256(ip) : null;

  await db.begin(async (tx) => {
    await tx`UPDATE profiles SET is_minor = true, guardian_status = 'pending', show_on_leaderboard = false, public_profile = false WHERE user_id = ${user.id}`;
    await tx`UPDATE parental_consents SET status = 'expired' WHERE child_user_id = ${user.id} AND status = 'pending'`;
    await tx`
      INSERT INTO parental_consents (
        child_user_id, guardian_email_hash, guardian_email_hint, guardian_name,
        token_hash, status, consent_text_version, expires_at, ip_hash
      ) VALUES (
        ${user.id}, ${sha256(gEmail)}, ${emailHint(gEmail)}, ${gName},
        ${tokenHash}, 'pending', ${PARENTAL_CONSENT_VERSION}, now() + interval '7 days', ${ipHash}
      )`;
  });

  const url = `${SITE_URL}/consent/${token}`;
  const safeName = escapeHtml(gName);
  const safeUrl = escapeHtml(url);
  const mailRes = await sendMail({
    to: gEmail,
    subject: "Violit — Xác nhận đồng ý của phụ huynh / Parent consent",
    text: `Xin chào ${gName},\n\nVui lòng mở đường dẫn sau để xem và xác nhận quyền sử dụng Violit cho con (hết hạn sau 7 ngày):\n${url}\n`,
    html: `<p>Xin chào ${safeName},</p><p>Vui lòng mở đường dẫn sau để xem và xác nhận quyền sử dụng Violit cho con (hết hạn sau 7 ngày):</p><p><a href="${safeUrl}">${safeUrl}</a></p>`,
  });

  return json({
    ok: true,
    mailerConfigured: await isMailerConfigured(),
    sent: mailRes.sent,
    mode: mailRes.mode,
    hint: emailHint(gEmail),
  });
}
