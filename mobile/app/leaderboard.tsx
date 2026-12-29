import type { ComponentProps } from "react";
import { LeaderboardView } from "@/components/pages/LeaderboardView";
import { useLang, useT } from "@/lib/i18n-client";
import { useData } from "~/lib/data";
import { Screen, Waiting } from "~/ui/Screen";

export type Board = Omit<ComponentProps<typeof LeaderboardView>, "lang" | "t">;

export default function Leaderboard() {
  const lang = useLang();
  const t = useT();
  const { data, error, reload } = useData<Board>("/api/app/leaderboard");
  return (
    <Screen name="leaderboard" keep>
      {data ? <LeaderboardView {...data} lang={lang} t={t} /> : <Waiting error={error} retry={reload} />}
    </Screen>
  );
}
