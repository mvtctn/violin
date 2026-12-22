import "server-only";
import { getVapid } from "./app-secrets";
import { sql } from "./db";
import { buildPracticeReminderEmail } from "./email-templates";
import { isMailerConfigured, sendMail } from "./mailer";
import { sendPush } from "./push";

const LEAD_MIN = 10;
/** Máy chủ khởi động lại hoặc cron chạy trễ thì vẫn nhắc bù trong khoảng này sau giờ hẹn. */
const LATE_MIN = 5;
const BATCH = 100;
const BUDGET_MS = 45_000;

type Due = { user_id: string; time_of_day: string; focus: string; minutes: number; email: string | null; display_name: string | null; locale: string | null; wants_email: boolean };

/**
 * Nhắc các buổi tập sắp tới theo múi giờ của từng người. Mỗi buổi được đánh dấu trước khi gửi,
 * nên chạy trùng, chạy trễ hay chạy trên nhiều máy chủ cũng chỉ nhắc một lần.
 */
export async function sendDueReminders(): Promise<{ sent: number; emailsSent: number; cleaned: number; due: number }> {
  const out = { sent: 0, emailsSent: 0, cleaned: 0, due: 0 };
  const [vapid, mail] = await Promise.all([getVapid(), isMailerConfigured()]);
  if (!vapid && !mail) return out;
  const db = sql();
  // Múi giờ do người dùng nhập: chỉ dùng tên cơ sở dữ liệu biết, còn lại coi như giờ Việt Nam
  const zones = (
    await db<{ name: string }[]>`
      SELECT name FROM pg_timezone_names
      WHERE name IN (SELECT DISTINCT p.timezone FROM profiles p JOIN schedules s ON s.user_id = p.user_id)`
  ).map((z) => z.name);

  const started = Date.now();
  while (Date.now() - started < BUDGET_MS) {
    const due = await db<Due[]>`
      WITH c AS (
        SELECT s.id, d.day
        FROM schedules s
        JOIN profiles p ON p.user_id = s.user_id
        CROSS JOIN LATERAL (SELECT CASE WHEN p.timezone = ANY(${zones}) THEN p.timezone ELSE 'Asia/Ho_Chi_Minh' END AS tz) z
        CROSS JOIN LATERAL (SELECT (now() AT TIME ZONE z.tz)::date + n AS day FROM generate_series(-1, 1) n) d
        CROSS JOIN LATERAL (
          SELECT (d.day + make_interval(hours => left(s.time_of_day, 2)::int, mins => right(s.time_of_day, 2)::int)) AT TIME ZONE z.tz AS at
        ) t
        WHERE s.weekday = extract(dow FROM d.day)
          AND t.at > now() - make_interval(mins => ${LATE_MIN})
          AND t.at <= now() + make_interval(mins => ${LEAD_MIN})
          AND s.last_reminded_on IS DISTINCT FROM d.day
          AND p.suspended_at IS NULL
        ORDER BY t.at
        LIMIT ${BATCH}
        FOR UPDATE OF s SKIP LOCKED
      )
      UPDATE schedules s SET last_reminded_on = c.day
      FROM c, profiles p
      WHERE s.id = c.id AND p.user_id = s.user_id
      RETURNING s.user_id, s.time_of_day, s.focus, s.minutes, p.email, p.display_name, p.locale, p.practice_reminder AS wants_email`;
    if (!due.length) break;
    out.due += due.length;

    if (vapid) {
      const subs = await db<{ user_id: string; endpoint: string; p256dh: string; auth: string; lang: string }[]>`
        SELECT user_id, endpoint, p256dh, auth, lang FROM push_subscriptions WHERE user_id = ANY(${due.map((d) => d.user_id)})`;
      const jobs = due.flatMap((d) => subs.filter((s) => s.user_id === d.user_id).map((s) => ({ d, s })));
      for (let i = 0; i < jobs.length; i += 10) {
        const res = await Promise.all(
          jobs.slice(i, i + 10).map(({ d, s }) => {
            const focus = d.focus ? `: ${d.focus}` : "";
            return sendPush(
              vapid,
              s,
              s.lang === "en"
                ? { title: "Time to practice violin!", body: `${d.minutes} min session at ${d.time_of_day}${focus}.`, url: "/practice" }
                : { title: "Sắp đến giờ tập violin!", body: `Buổi tập ${d.minutes} phút lúc ${d.time_of_day}${focus}.`, url: "/practice" },
            );
          }),
        );
        for (const r of res) {
          if (r === "sent") out.sent++;
          else if (r === "gone") out.cleaned++;
        }
      }
    }
    if (mail) {
      const seen = new Set<string>();
      for (const d of due) {
        if (!d.wants_email || !d.email || seen.has(d.user_id)) continue;
        seen.add(d.user_id);
        const res = await sendMail(
          buildPracticeReminderEmail({ to: d.email, name: d.display_name, minutes: d.minutes, focus: d.focus, en: d.locale === "en" }),
          { template: "practice_reminder" },
        );
        if (res.sent) out.emailsSent++;
      }
    }
    if (due.length < BATCH) break;
  }
  return out;
}
