import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getState, practiceHistory, vnToday } from "@/lib/progress";
import { getT } from "@/i18n/server";
import { Heatmap } from "@/components/Heatmap";
import { ScheduleEditor } from "./editor";
import { PushReminderButton } from "@/components/PushReminderButton";
import { Icon } from "@/components/art/Icons";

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
  const KIND: Record<string, string> = {
    free: t("s.k.free"),
    lesson: t("s.k.lesson"),
    test: t("s.k.test"),
    tuner: t("s.k.tuner"),
    metronome: t("s.k.metronome"),
  };
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("s.title1")} <span className="text-gradient">{t("s.title2")}</span>
        </h1>
        <p className="mt-2 text-muted">{t("s.intro")}</p>
      </div>
      <PushReminderButton />
      <ScheduleEditor initial={items} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-display text-xl">{t("s.last12")}</h2>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Icon name="flame" className="h-4 w-4 text-amber" />
            {t("s.streakLine", { a: st.profile.streak, b: st.profile.best_streak, c: st.profile.daily_goal_min }).replace("🔥 ", "")}
          </p>
          <Heatmap data={hist} today={vnToday()} goal={st.profile.daily_goal_min} lang={lang} />
        </div>
        <div className="card p-6">
          <h2 className="mb-3 font-display text-xl">{t("s.recent")}</h2>
          {sessions.length ? (
            <ul className="divide-y divide-white/5 text-sm">
              {sessions.map((s, i) => (
                <li key={i} className="flex justify-between gap-3 py-2">
                  <span>
                    {s.d} · {KIND[s.kind] ?? s.kind}
                    {s.note ? <span className="text-muted"> – {s.note}</span> : null}
                  </span>
                  <span className="text-gold">{s.minutes}′</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{t("s.none")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
