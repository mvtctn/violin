import { TunerView } from "@/components/pages/TunerView";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";

export default function Page() {
  const t = useT();
  return (
    <Screen name="tuner">
      <TunerView t={t} />
    </Screen>
  );
}
