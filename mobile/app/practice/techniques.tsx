import { TechniquesView } from "@/components/pages/TechniquesView";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";

export default function Page() {
  const t = useT();
  return (
    <Screen name="techniques">
      <TechniquesView t={t} />
    </Screen>
  );
}
