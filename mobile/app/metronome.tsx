import { PracticeMetronome } from "@/components/practice/PracticeMetronome";
import { useLang } from "@/lib/i18n-client";
import { Screen } from "~/ui/Screen";

export default function Metronome() {
  return (
    <Screen name="metronome">
      <div className="card p-4">
        <PracticeMetronome />
      </div>
    </Screen>
  );
}
