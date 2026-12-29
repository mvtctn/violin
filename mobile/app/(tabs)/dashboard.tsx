import { DashboardView } from "@/components/pages/DashboardView";
import { SkillReviewView } from "@/components/pages/SkillReviewView";
import { songsFor } from "@/content/localize";
import { useLang, useT } from "@/lib/i18n-client";
import { vnToday } from "@/lib/unlock";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Dashboard() {
  const { data, st, error, reload } = useApp();
  const lang = useLang();
  const t = useT();
  const today = vnToday();
  const dow = new Date(today + "T00:00:00Z").getUTCDay();
  return (
    <Screen name="dashboard" keep>
      {data && st ? (
        <DashboardView
          st={st}
          name={data.name}
          today={today}
          hist={data.hist}
          sched={data.schedule.filter((s) => s.weekday === dow)}
          hasAnySchedule={data.schedule.length > 0}
          review={data.skills.length > 0 && <SkillReviewView rows={data.skills} songs={songsFor(lang)} lang={lang} t={t} />}
          lang={lang}
          t={t}
        />
      ) : (
        <Waiting error={error} retry={reload} />
      )}
    </Screen>
  );
}
