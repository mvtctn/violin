import "server-only";
import * as webpush from "web-push";
import { sql } from "./db";

/** Gửi Web Push tới danh sách user nếu đã cấu hình VAPID; tự bỏ qua nếu thiếu khóa. */
export async function sendPushToUsers(userIds: string[], payloadVi: { title: string; body: string; url: string }, payloadEn?: { title: string; body: string; url: string }) {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subj = process.env.VAPID_SUBJECT || "mailto:admin@violin.vigebit.app";
  if (!pub || !priv || !userIds.length) return 0;

  webpush.setVapidDetails(subj, pub, priv);
  const db = sql();
  const subs = await db<{ endpoint: string; p256dh: string; auth: string; lang: string }[]>`
    SELECT endpoint, p256dh, auth, lang
    FROM push_subscriptions
    WHERE user_id = ANY(${userIds})
    LIMIT 100`;

  let sent = 0;
  for (const s of subs) {
    const p = s.lang === "en" && payloadEn ? payloadEn : payloadVi;
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(p),
        { timeout: 4000 },
      );
      sent++;
    } catch (err: unknown) {
      const code = (err as { statusCode?: number })?.statusCode;
      if (code === 404 || code === 410) {
        await db`DELETE FROM push_subscriptions WHERE endpoint = ${s.endpoint}`.catch(() => undefined);
      }
    }
  }
  return sent;
}
