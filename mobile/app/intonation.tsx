import { IntonationView } from "@/components/pages/IntonationView";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";

export default function Page() {
  const t = useT();
  return (
    <Screen name="intonation">
      <IntonationView t={t} />
    </Screen>
  );
}
