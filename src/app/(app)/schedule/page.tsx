import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getState, practiceHistory } from "@/lib/progress";
import { getT } from "@/i18n/server";
import { ScheduleView } from "@/components/pages/ScheduleView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.schedule") };
}

export default async function SchedulePage() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const st = await getState(user.id, user.email, user.name);
  const [items, hist, sessions] = await Promise.all([
    sql()<{ weekday: number; time: string; minutes: number; focus: string }[]>`SELECT weekday, time_of_day AS time, minutes, focus FROM schedules WHERE user_id = ${user.id} ORDER BY weekday, time_of_day`,
    practiceHistory(user.id),
    sql()<{ d: string; minutes: number; kind: string; ref_id: string | null; note: string | null }[]>`
      SELECT to_char(practice_date, 'DD/MM/YYYY') AS d, minutes, kind, ref_id, note FROM practice_sessions WHERE user_id = ${user.id} ORDER BY created_at DESC LIMIT 15`,
  ]);
  return <ScheduleView profile={st.profile} items={items} hist={hist} sessions={sessions} lang={lang} t={t} />;
}
