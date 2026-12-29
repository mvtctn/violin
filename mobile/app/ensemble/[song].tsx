import { useLocalSearchParams } from "expo-router";
import { EnsembleView } from "@/components/pages/EnsembleView";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";
import { WithSongs } from "~/ui/songs";

export default function EnsembleSong() {
  const { song } = useLocalSearchParams<{ song: string }>();
  const t = useT();
  return (
    <Screen name="ensemble" tab={false} fill>
      <WithSongs pick={song}>{(songs, initial) => <EnsembleView songs={songs} initial={initial} t={t} />}</WithSongs>
    </Screen>
  );
}
