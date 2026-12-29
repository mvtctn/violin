import { useLocalSearchParams } from "expo-router";
import type { ComponentProps } from "react";
import { TestView } from "@/components/pages/TestView";
import { useLang, useT } from "@/lib/i18n-client";
import { useData } from "~/lib/data";
import { Screen, Waiting } from "~/ui/Screen";

export default function Test() {
  const { levelId } = useLocalSearchParams<{ levelId: string }>();
  const lang = useLang();
  const t = useT();
  const { data, error, reload } = useData<{ questions: ComponentProps<typeof TestView>["questions"] }>(`/api/app/test/${levelId}?lang=${lang}`);
  const locked = error === "locked";
  return <Screen name="test">{data || locked ? <TestView levelId={levelId} questions={data?.questions ?? []} open={!locked} lang={lang} t={t} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
