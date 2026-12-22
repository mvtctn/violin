import "server-only";
import * as webpush from "web-push";
import { getVapid, type Vapid } from "./app-secrets";
import { sql } from "./db";

export type PushPayload = { title: string; body: string; url: string };
export type PushTarget = { endpoint: string; p256dh: string; auth: string };

const CONCURRENCY = 10;
const TIMEOUT_MS = 5000;

/** Gửi tới một thiết bị. Đăng ký đã hết hiệu lực thì xóa luôn. */
export async function sendPush(vapid: Vapid, s: PushTarget, payload: PushPayload): Promise<"sent" | "gone" | "failed"> {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
      timeout: TIMEOUT_MS,
      vapidDetails: vapid,
    });
    return "sent";
  } catch (err: unknown) {
    const code = (err as { statusCode?: number })?.statusCode;
    if (code !== 404 && code !== 410) return "failed";
    await sql()`DELETE FROM push_subscriptions WHERE endpoint = ${s.endpoint}`.catch(() => undefined);
    return "gone";
  }
}

/** Gửi Web Push tới mọi thiết bị của danh sách user; bỏ qua nếu chưa có khóa VAPID. */
export async function pushToUsers(userIds: string[], payloadVi: PushPayload, payloadEn?: PushPayload): Promise<{ sent: number; failed: number }> {
  const res = { sent: 0, failed: 0 };
  const vapid = userIds.length ? await getVapid() : null;
  if (!vapid) return res;
  const subs = await sql()<(PushTarget & { lang: string })[]>`
    SELECT endpoint, p256dh, auth, lang FROM push_subscriptions WHERE user_id = ANY(${userIds})`;
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, subs.length) }, async () => {
      while (next < subs.length) {
        const s = subs[next++];
        const r = await sendPush(vapid, s, s.lang === "en" && payloadEn ? payloadEn : payloadVi);
        res[r === "sent" ? "sent" : "failed"]++;
      }
    }),
  );
  return res;
}

export async function sendPushToUsers(userIds: string[], payloadVi: PushPayload, payloadEn?: PushPayload): Promise<number> {
  return (await pushToUsers(userIds, payloadVi, payloadEn)).sent;
}
