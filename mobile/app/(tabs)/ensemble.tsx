import { EnsembleView } from "@/components/pages/EnsembleView";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";
import { WithSongs } from "~/ui/songs";

export default function Ensemble() {
  const t = useT();
  return (
    <Screen name="ensemble" fill>
      <WithSongs pick={0}>{(songs, initial) => <EnsembleView songs={songs} initial={initial} t={t} />}</WithSongs>
    </Screen>
  );
}
