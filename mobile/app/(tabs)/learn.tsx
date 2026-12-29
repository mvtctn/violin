import { LearnView } from "@/components/pages/LearnView";
import { useLang, useT } from "@/lib/i18n-client";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Learn() {
  const { st, error, reload } = useApp();
  const lang = useLang();
  const t = useT();
  return <Screen name="learn" keep>{st ? <LearnView st={st} lang={lang} t={t} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
