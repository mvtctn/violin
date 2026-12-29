import { PracticeMetronome } from "@/components/practice/PracticeMetronome";
import { useLang } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";

export default function Metronome() {
  return (
    <Screen name="metronome">
      <PracticeMetronome />
    </Screen>
  );
}
