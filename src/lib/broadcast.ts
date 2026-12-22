import "server-only";
import { getVapid } from "./app-secrets";
import { sql } from "./db";
import { buildAnnouncementEmail } from "./email-templates";
import { isMailerConfigured, sendMail } from "./mailer";
import { pushToUsers } from "./push";
import { unsubscribeUrl } from "./unsubscribe";

export type Channel = "push" | "inapp" | "email";
export type Audience = "all" | "student" | "teacher";

type Job = {
  id: string;
  channel: Channel;
  role: Audience;
  title_vi: string;
  title_en: string;
  body_vi: string;
  body_en: string;
  cursor: string;
};
type Recipient = { user_id: string; email: string; display_name: string | null; locale: string | null };

const PUSH_PAGE = 200;
const EMAIL_PAGE = 50;
/** Resend giới hạn số email mỗi giây; giãn đều để không bị từ chối. */
const EMAIL_GAP_MS = 550;
/** Lỗi của cả hệ thống email, gửi tiếp cho người khác cũng hỏng. */
const FATAL = new Set(["not_configured", "http_401", "http_403"]);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Người nhận của một kênh. Email loại tài khoản dưới 16 tuổi và người đã từ chối nhận. */
function recipients(channel: Channel, role: Audience, after: string) {
  const db = sql();
  return db`
    FROM profiles p
    WHERE p.user_id > ${after}
      AND p.user_id NOT IN ('__deleted_user__', '__system__')
      AND p.suspended_at IS NULL
      AND (${role} = 'all' OR p.role = ${role})
      ${channel === "email" ? db`AND NOT p.is_minor AND p.email_announcements AND COALESCE(p.email, '') <> ''` : db``}
      ${channel === "push" ? db`AND EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = p.user_id)` : db``}`;
}

export async function countRecipients(channel: Channel, role: Audience): Promise<number> {
  const [row] = await sql()<{ n: number }[]>`SELECT count(*)::int AS n ${recipients(channel, role, "")}`;
  return row.n;
}

/** Kênh chưa cấu hình thì báo lỗi ngay cho quản trị viên, không ghi là đã gửi. */
export async function channelProblem(channel: Channel): Promise<string | null> {
  if (channel === "email") return (await isMailerConfigured()) ? null : "email_not_configured";
  if (channel === "push") return (await getVapid()) ? null : "push_not_configured";
  return null;
}

/**
 * Gửi tiếp một thông báo đang ở trạng thái `sending`, tối đa `budgetMs`. Vị trí được ghi trước mỗi lần gửi,
 * nên máy chủ khởi động lại giữa chừng thì cùng lắm sót một lượt, không gửi trùng.
 */
export async function deliverBroadcast(id: string, budgetMs: number): Promise<void> {
  const db = sql();
  const until = Date.now() + budgetMs;
  const [job] = await db<Job[]>`
    UPDATE broadcasts SET locked_at = now()
    WHERE id = ${id} AND status = 'sending' AND (locked_at IS NULL OR locked_at < now() - interval '3 minutes')
    RETURNING id, channel, COALESCE(audience->>'role', 'all') AS role, title_vi, title_en, body_vi, body_en, cursor`;
  if (!job) return;

  let cursor = job.cursor;
  const advance = (to: string) => db`UPDATE broadcasts SET cursor = ${to}, locked_at = now() WHERE id = ${id}`;
  const count = (sent: number, failed: number) => db`
    UPDATE broadcasts SET sent_count = sent_count + ${sent}, failed_count = failed_count + ${failed}, locked_at = now() WHERE id = ${id}`;

  while (Date.now() < until) {
    const page = await db<Recipient[]>`
      SELECT p.user_id, p.email, p.display_name, p.locale
      ${recipients(job.channel, job.role, cursor)}
      ORDER BY p.user_id LIMIT ${job.channel === "push" ? PUSH_PAGE : EMAIL_PAGE}`;
    if (!page.length) {
      await db`
        UPDATE broadcasts SET status = CASE WHEN sent_count = 0 AND failed_count > 0 THEN 'failed' ELSE 'sent' END, sent_at = now(), locked_at = NULL
        WHERE id = ${id}`;
      return;
    }

    if (job.channel === "push") {
      cursor = page[page.length - 1].user_id;
      await advance(cursor);
      const r = await pushToUsers(
        page.map((p) => p.user_id),
        { title: job.title_vi, body: job.body_vi, url: "/dashboard" },
        { title: job.title_en, body: job.body_en, url: "/dashboard" },
      );
      await count(r.sent, r.failed);
      continue;
    }

    for (const p of page) {
      if (Date.now() >= until) break;
      const before = cursor;
      cursor = p.user_id;
      await advance(cursor);
      const en = p.locale === "en";
      const msg = buildAnnouncementEmail({
        to: p.email,
        name: p.display_name,
        title: en ? job.title_en : job.title_vi,
        body: en ? job.body_en : job.body_vi,
        unsubscribe: unsubscribeUrl(p.user_id),
        en,
      });
      let r = await sendMail(msg, { template: "broadcast" });
      for (let i = 1; i <= 3 && r.errorCode === "http_429"; i++) {
        await wait(2000 * i);
        r = await sendMail(msg, { template: "broadcast" });
      }
      if (r.errorCode && FATAL.has(r.errorCode)) {
        await db`UPDATE broadcasts SET status = 'failed', cursor = ${before}, locked_at = NULL WHERE id = ${id}`;
        return;
      }
      await count(r.sent ? 1 : 0, r.sent ? 0 : 1);
      await wait(EMAIL_GAP_MS);
    }
  }
  await db`UPDATE broadcasts SET locked_at = NULL WHERE id = ${id}`;
}

/** Cron gọi: chạy tiếp thông báo bị dừng giữa chừng (máy chủ khởi động lại, hết thời gian). */
export async function resumeBroadcasts(budgetMs: number): Promise<void> {
  const until = Date.now() + budgetMs;
  const rows = await sql()<{ id: string }[]>`SELECT id FROM broadcasts WHERE status = 'sending' ORDER BY created_at LIMIT 5`;
  for (const r of rows) {
    if (Date.now() >= until) return;
    await deliverBroadcast(r.id, until - Date.now());
  }
}
