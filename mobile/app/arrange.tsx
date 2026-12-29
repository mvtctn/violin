import { ArrangeView } from "@/components/pages/ArrangeView";
import { useLang, useT } from "@/lib/i18n-client";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Page() {
  const { data, st, error, reload } = useApp();
  const lang = useLang();
  const t = useT();
  return <Screen name="arrange" >{data && st ? <ArrangeView saved={data.arrangements} en={lang === "en"} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
