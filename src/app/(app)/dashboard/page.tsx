import { requireUser, displayName } from "@/lib/auth";
import { getState, practiceHistory, vnToday } from "@/lib/progress";
import { sql } from "@/lib/db";
import { getT } from "@/i18n/server";
import { Suspense } from "react";
import { SkillReview } from "@/components/SkillReview";
import { DashboardView } from "@/components/pages/DashboardView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.dashboard") };
}

export default async function Dashboard() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const st = await getState(user.id, user.email, user.name);
  const today = vnToday();
  const dow = new Date(today + "T00:00:00Z").getUTCDay();
  const [hist, sched, schedCountRows] = await Promise.all([
    practiceHistory(user.id),
    sql()<{ time: string; minutes: number; focus: string }[]>`SELECT time_of_day AS time, minutes, focus FROM schedules WHERE user_id = ${user.id} AND weekday = ${dow} ORDER BY time_of_day`,
    sql()<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM schedules WHERE user_id = ${user.id}`,
  ]);
  const hasAnySchedule = (schedCountRows[0]?.cnt ?? 0) > 0;
  return (
    <DashboardView
      st={st}
      name={displayName(user, st.profile.display_name)}
      today={today}
      hist={hist}
      sched={sched}
      hasAnySchedule={hasAnySchedule}
      lang={lang}
      t={t}
      review={
        <Suspense fallback={null}>
          <SkillReview userId={user.id} today={today} lang={lang} t={t} />
        </Suspense>
      }
    />
  );
}
