import { AwardsView } from "@/components/pages/AwardsView";
import { useLang, useT } from "@/lib/i18n-client";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Page() {
  const { data, st, error, reload } = useApp();
  const lang = useLang();
  const t = useT();
  return <Screen name="awards" keep>{data && st ? <AwardsView st={st} certsOn={data.certsOn} lang={lang} t={t} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
