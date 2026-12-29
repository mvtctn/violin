import { SheetView } from "@/components/pages/SheetView";
import { useT } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";
import { WithSongs } from "~/ui/songs";

export default function Page() {
  const t = useT();
  return (
    <Screen name="sheet">
      <WithSongs pick={0}>{(songs, initial) => <SheetView songs={songs} initial={initial} t={t} />}</WithSongs>
    </Screen>
  );
}
