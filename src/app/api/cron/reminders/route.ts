import * as webpush from "web-push";
import { json } from "@/lib/api";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const MAX_PER_RUN = 200;
const SEND_TIMEOUT_MS = 5000;

async function handleReminders(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== `Bearer ${secret}`) {
    return json({ error: "unauthorized" }, 401);
  }
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subj = process.env.VAPID_SUBJECT || "mailto:admin@violin.vigebit.app";
  if (!pub || !priv) {
    return json({ enabled: false, sent: 0, cleaned: 0 }, 200);
  }
  webpush.setVapidDetails(subj, pub, priv);

  const target = new Date(Date.now() + 10 * 60 * 1000);
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(target);
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const wk = map[fmt.find((p) => p.type === "weekday")?.value ?? "Sun"] ?? 0;
  const hh = fmt.find((p) => p.type === "hour")?.value ?? "00";
  const mm = fmt.find((p) => p.type === "minute")?.value ?? "00";
  const hhmm = `${hh}:${mm}`;

  const db = sql();
  const rows = await db<{ endpoint: string; p256dh: string; auth: string; lang: string; focus: string; minutes: number }[]>`
    SELECT ps.endpoint, ps.p256dh, ps.auth, ps.lang, s.focus, s.minutes
    FROM schedules s
    JOIN push_subscriptions ps ON ps.user_id = s.user_id
    WHERE s.weekday = ${wk} AND s.time_of_day = ${hhmm}
    LIMIT ${MAX_PER_RUN}`;

  let sent = 0;
  let cleaned = 0;
  for (const r of rows) {
    const en = r.lang === "en";
    const payload = JSON.stringify({
      title: en ? "Time to practice violin!" : "Sắp đến giờ tập violin!",
      body: en
        ? `${r.minutes} min session in 10 minutes${r.focus ? `: ${r.focus}` : ""}.`
        : `Còn 10 phút nữa tới buổi tập ${r.minutes} phút${r.focus ? `: ${r.focus}` : ""}.`,
      url: "/practice",
    });
    try {
      await webpush.sendNotification(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        payload,
        { timeout: SEND_TIMEOUT_MS },
      );
      sent++;
    } catch (err: unknown) {
      const status = (err as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) {
        await db`DELETE FROM push_subscriptions WHERE endpoint = ${r.endpoint}`;
        cleaned++;
      }
    }
  }
  return json({ ok: true, checkedTime: hhmm, weekday: wk, sent, cleaned, cappedAt: MAX_PER_RUN });
}

export async function GET(req: Request) {
  return handleReminders(req);
}

export async function POST(req: Request) {
  return handleReminders(req);
}
