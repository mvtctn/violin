import { ChallengesView } from "@/components/pages/ChallengesView";
import { useT } from "@/lib/i18n-client";
import { useApp } from "~/lib/app-state";
import { useData } from "~/lib/data";
import { Screen, Waiting } from "~/ui/Screen";
import type { Board } from "./leaderboard";

export default function Challenges() {
  const t = useT();
  const { data, error, reload } = useApp();
  const board = useData<Board>(data && !data.hiddenLinks.includes("/leaderboard") ? "/api/app/leaderboard" : null);
  return (
    <Screen name="challenges" keep>
      {data ? <ChallengesView weekDays={data.weekDays} league={board.data?.rows.slice(0, 25) ?? null} t={t} /> : <Waiting error={error} retry={reload} />}
    </Screen>
  );
}
