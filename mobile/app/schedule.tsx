import { ScheduleView } from "@/components/pages/ScheduleView";
import { useLang, useT } from "@/lib/i18n-client";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Page() {
  const { data, st, error, reload } = useApp();
  const lang = useLang();
  const t = useT();
  return <Screen name="schedule" keep>{data && st ? <ScheduleView profile={st.profile} items={data.schedule} hist={data.hist} sessions={data.sessions} lang={lang} t={t} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
