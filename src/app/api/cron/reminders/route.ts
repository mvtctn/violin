import { after } from "next/server";
import { resumeBroadcasts } from "@/lib/broadcast";
import { sendDueReminders } from "@/lib/reminders";
import { json } from "@/lib/api";
import { sql } from "@/lib/db";
import { vnToday } from "@/lib/progress";
import { isMailerConfigured, hashEmail, sendMail } from "@/lib/mailer";
import { buildReengagementEmail, buildWeeklySummaryEmail } from "@/lib/email-templates";

export const dynamic = "force-dynamic";

const MAX_PER_RUN = 200;

async function notRecentlyMailed<T extends { email: string }>(template: string, days: number, rows: readonly T[]): Promise<T[]> {
  const recent = await sql()<{ h: string }[]>`
    SELECT DISTINCT recipient_hash AS h FROM email_log
    WHERE template = ${template} AND created_at >= now() - make_interval(days => ${days})`;
  const seen = new Set(recent.map((x) => x.h));
  return rows.filter((r) => !seen.has(hashEmail(r.email))).slice(0, MAX_PER_RUN);
}

async function handleReminders(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  if (!secret || auth !== `Bearer ${secret}`) {
    return json({ error: "unauthorized" }, 401);
  }
  after(() => resumeBroadcasts(50_000));
  const wk = new Date(`${vnToday()}T00:00:00Z`).getUTCDay();

  const url = new URL(req.url);
  const task = url.searchParams.get("task") ?? "all"; // all | reminders | reengage | weekly
  const forceWeekly = url.searchParams.get("force") === "1";

  const db = sql();
  const due = task === "all" || task === "reminders" ? await sendDueReminders() : { sent: 0, emailsSent: 0, cleaned: 0, due: 0 };
  const mailEnabled = task !== "reminders" && (await isMailerConfigured());

  let reengageSent = 0;
  if (mailEnabled && (task === "all" || task === "reengage")) {
    const inactiveRows = await notRecentlyMailed("reengage_d2", 14, await db<{ email: string; display_name: string | null; locale: string | null }[]>`
      SELECT p.email, p.display_name, p.locale
      FROM profiles p
      WHERE p.user_id <> '__deleted_user__'
        AND p.user_id <> '__system__'
        AND p.practice_reminder = true
        AND p.suspended_at IS NULL
        AND p.email IS NOT NULL
        AND p.email <> ''
        AND (
          (p.last_practice_date BETWEEN ${vnToday()}::date - 7 AND ${vnToday()}::date - 2)
          OR (p.last_practice_date IS NULL AND p.created_at BETWEEN now() - interval '7 days' AND now() - interval '2 days')
        )
      ORDER BY p.user_id`);

    for (const r of inactiveRows) {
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
    const weeklyRows = await notRecentlyMailed("weekly_summary", 6, await db<{
      email: string;
      display_name: string | null;
      locale: string | null;
      streak: number;
      minutes_7d: number;
      lessons_done: number;
    }[]>`
      SELECT
        p.email, p.display_name, p.locale, p.streak,
        COALESCE((SELECT sum(ps.minutes)::int FROM practice_sessions ps WHERE ps.user_id = p.user_id AND ps.practice_date >= ${vnToday()}::date - 7), 0) AS minutes_7d,
        (SELECT count(*)::int FROM lesson_progress lp WHERE lp.user_id = p.user_id AND lp.status = 'completed') AS lessons_done
      FROM profiles p
      WHERE p.user_id <> '__deleted_user__'
        AND p.user_id <> '__system__'
        AND p.practice_reminder = true
        AND p.suspended_at IS NULL
        AND p.email IS NOT NULL
        AND p.email <> ''
      ORDER BY p.user_id`);

    for (const r of weeklyRows) {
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

  return json({ ok: true, ...due, reengageSent, weeklySent, cappedAt: MAX_PER_RUN });
}

export async function GET(req: Request) {
  return handleReminders(req);
}

export async function POST(req: Request) {
  return handleReminders(req);
}
