import { HeroView } from "@/components/pages/HeroView";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";
import { WithSongs } from "~/ui/songs";

export default function Page() {
  const t = useT();
  return (
    <Screen name="hero">
      <WithSongs pick={1}>{(songs, initial) => <HeroView songs={songs} initial={initial} t={t} />}</WithSongs>
    </Screen>
  );
}
