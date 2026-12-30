import { PageTitle } from "@/components/PageTitle";
import type { LearnerState } from "@/lib/progress";
import { vnToday } from "@/lib/unlock";
import type { Lang, TFn } from "@/i18n/dict";
import { Heatmap } from "@/components/Heatmap";
import { ScheduleEditor } from "@/app/(app)/schedule/editor";
import { PushReminderButton } from "@/components/PushReminderButton";
import { Icon } from "@/components/art/Icons";

type Props = {
  profile: LearnerState["profile"];
  items: { weekday: number; time: string; minutes: number; focus: string }[];
  hist: { d: string; minutes: number }[];
  sessions: { d: string; minutes: number; kind: string; ref_id: string | null; note: string | null }[];
  lang: Lang;
  t: TFn;
};

export function ScheduleView({ profile, items, hist, sessions, lang, t }: Props) {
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
        <PageTitle>
          {t("s.title1")} <span className="text-gradient">{t("s.title2")}</span>
        </PageTitle>
        <p className="mt-1.5 text-sm text-muted sm:text-base">{t("s.intro")}</p>
      </div>
      <PushReminderButton />
      <ScheduleEditor initial={items} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5 sm:p-6">
          <h2 className="font-display text-xl">{t("s.last12")}</h2>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Icon name="flame" className="h-4 w-4 text-amber" />
            {t("s.streakLine", { a: profile.streak, b: profile.best_streak, c: profile.daily_goal_min })}
          </p>
          <Heatmap data={hist} today={vnToday()} goal={profile.daily_goal_min} lang={lang} />
        </div>
        <div className="card p-5 sm:p-6">
          <h2 className="mb-3 font-display text-xl">{t("s.recent")}</h2>
          {sessions.length ? (
            <ul className="divide-y divide-white/5 text-sm">
              {sessions.map((s, i) => (
                <li key={i} className="flex justify-between gap-3 py-2">
                  <span>
                    {s.d} · {KIND[s.kind] ?? s.kind}
                    {s.note ? <span className="text-muted"> – {s.note}</span> : null}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-gold">{s.minutes}′</span>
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
