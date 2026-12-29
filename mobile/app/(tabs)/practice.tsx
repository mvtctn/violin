import { PracticeStudio } from "@/components/practice/PracticeStudio";
import { vnToday } from "@/lib/unlock";
import { useApp } from "~/lib/app-state";
import { Screen, Waiting } from "~/ui/Screen";

export default function Practice() {
  const { data, error, reload } = useApp();
  const today = vnToday();
  const p = data?.profile;
  const alive = p?.last_practice_date && (Date.parse(today) - Date.parse(p.last_practice_date)) / 86400000 <= 1;
  return (
    <Screen name="practice" bottom={110}>
      {data && p ? <PracticeStudio initialTodayMin={data.hist.find((h) => h.d === today)?.minutes ?? 0} dailyGoalMin={p.daily_goal_min} streak={alive ? p.streak : 0} /> : <Waiting error={error} retry={reload} />}
    </Screen>
  );
}
