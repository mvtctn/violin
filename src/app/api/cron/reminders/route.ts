import * as webpush from "web-push";
import { json } from "@/lib/api";
import { sql } from "@/lib/db";
import { isMailerConfigured, hashEmail, sendMail } from "@/lib/mailer";
import { buildPracticeReminderEmail, buildReengagementEmail, buildWeeklySummaryEmail } from "@/lib/email-templates";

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
  const pushEnabled = Boolean(pub && priv);
  const mailEnabled = await isMailerConfigured();
  if (!pushEnabled && !mailEnabled) {
    return json({ enabled: false, sent: 0, emailsSent: 0, cleaned: 0 }, 200);
  }
  if (pushEnabled) webpush.setVapidDetails(subj, pub!, priv!);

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

  const url = new URL(req.url);
  const task = url.searchParams.get("task") ?? "all"; // all | reminders | reengage | weekly
  const forceWeekly = url.searchParams.get("force") === "1";

  const db = sql();
  let sent = 0;
  let cleaned = 0;
  if (pushEnabled && (task === "all" || task === "reminders")) {
    const rows = await db<{ endpoint: string; p256dh: string; auth: string; lang: string; focus: string; minutes: number }[]>`
      SELECT ps.endpoint, ps.p256dh, ps.auth, ps.lang, s.focus, s.minutes
      FROM schedules s
      JOIN push_subscriptions ps ON ps.user_id = s.user_id
      WHERE s.weekday = ${wk} AND s.time_of_day = ${hhmm}
      LIMIT ${MAX_PER_RUN}`;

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
  }

  let emailsSent = 0;
  if (mailEnabled && (task === "all" || task === "reminders")) {
    const emailRows = await db<{ email: string; display_name: string | null; locale: string | null; focus: string; minutes: number }[]>`
      SELECT DISTINCT ON (p.user_id) p.email, p.display_name, p.locale, s.focus, s.minutes
      FROM schedules s
      JOIN profiles p ON p.user_id = s.user_id
      WHERE s.weekday = ${wk}
        AND s.time_of_day = ${hhmm}
        AND p.practice_reminder = true
        AND p.suspended_at IS NULL
        AND p.email IS NOT NULL
        AND p.email <> ''
      LIMIT ${MAX_PER_RUN}`;

    for (const r of emailRows) {
      const res = await sendMail(
        buildPracticeReminderEmail({
          to: r.email,
          name: r.display_name,
          minutes: r.minutes,
          focus: r.focus,
          en: r.locale === "en",
        }),
        { template: "practice_reminder" },
      );
      if (res.sent) emailsSent++;
    }
  }

  let reengageSent = 0;
  if (mailEnabled && (task === "all" || task === "reengage")) {
    const inactiveRows = await db<{ email: string; display_name: string | null; locale: string | null }[]>`
      SELECT p.email, p.display_name, p.locale
      FROM profiles p
      WHERE p.user_id <> '__deleted_user__'
        AND p.user_id <> '__system__'
        AND p.practice_reminder = true
        AND p.suspended_at IS NULL
        AND p.email IS NOT NULL
        AND p.email <> ''
        AND (
          (p.last_practice_date BETWEEN CURRENT_DATE - 7 AND CURRENT_DATE - 2)
          OR (p.last_practice_date IS NULL AND p.created_at BETWEEN now() - interval '7 days' AND now() - interval '2 days')
        )
      LIMIT ${MAX_PER_RUN}`;

    for (const r of inactiveRows) {
      const h = hashEmail(r.email);
      const [recent] = await db<{ id: string }[]>`
        SELECT id FROM email_log
        WHERE recipient_hash = ${h} AND template = 'reengage_d2' AND created_at >= now() - interval '14 days'
        LIMIT 1`;
      if (recent) continue;
      const res = await sendMail(
        buildReengagementEmail({ to: r.email, name: r.display_name, en: r.locale === "en" }),
        { template: "reengage_d2" },
      );
      if (res.sent) reengageSent++;
    }
  }

  let weeklySent = 0;
  const isSunday = wk === 0;
  if (mailEnabled && ((task === "all" && isSunday) || task === "weekly") && (isSunday || forceWeekly)) {
    const weeklyRows = await db<{
      email: string;
      display_name: string | null;
      locale: string | null;
      streak: number;
      minutes_7d: number;
      lessons_done: number;
    }[]>`
      SELECT
        p.email, p.display_name, p.locale, p.streak,
        COALESCE((SELECT sum(ps.minutes)::int FROM practice_sessions ps WHERE ps.user_id = p.user_id AND ps.practice_date >= CURRENT_DATE - 7), 0) AS minutes_7d,
        (SELECT count(*)::int FROM lesson_progress lp WHERE lp.user_id = p.user_id AND lp.status = 'completed') AS lessons_done
      FROM profiles p
      WHERE p.user_id <> '__deleted_user__'
        AND p.user_id <> '__system__'
        AND p.practice_reminder = true
        AND p.suspended_at IS NULL
        AND p.email IS NOT NULL
        AND p.email <> ''
      LIMIT ${MAX_PER_RUN}`;

    for (const r of weeklyRows) {
      const h = hashEmail(r.email);
      const [recent] = await db<{ id: string }[]>`
        SELECT id FROM email_log
        WHERE recipient_hash = ${h} AND template = 'weekly_summary' AND created_at >= now() - interval '6 days'
        LIMIT 1`;
      if (recent) continue;
      const res = await sendMail(
        buildWeeklySummaryEmail({
          to: r.email,
          name: r.display_name,
          minutes7d: r.minutes_7d,
          streak: r.streak,
          lessonsDone: r.lessons_done,
          en: r.locale === "en",
        }),
        { template: "weekly_summary" },
      );
      if (res.sent) weeklySent++;
    }
  }

  return json({ ok: true, checkedTime: hhmm, weekday: wk, sent, emailsSent, reengageSent, weeklySent, cappedAt: MAX_PER_RUN });
}

export async function GET(req: Request) {
  return handleReminders(req);
}

export async function POST(req: Request) {
  return handleReminders(req);
}
