import { useMemo } from "react";
import type { SavedArrangement } from "@/lib/arrange/store";
import type { Notice } from "@/lib/notices";
import type { LearnerState, Profile } from "@/lib/progress";
import { useData, useToken } from "./data";
import type { Slot } from "./reminders";

export type AppData = {
  name: string;
  accountName: string | null;
  email: string;
  profile: Profile;
  completed: [string, { best_score: number; self: boolean }][];
  passedTests: string[];
  bestTest: [string, number][];
  badges: [string, string][];
  hist: { d: string; minutes: number }[];
  schedule: Slot[];
  sessions: { d: string; minutes: number; kind: string; ref_id: string | null; note: string | null }[];
  weekDays: number;
  certsCount: number;
  skills: { skill_key: string; accuracy: number }[];
  arrangements: SavedArrangement[];
  notices: Notice[];
  hiddenLinks: string[];
  certsOn: boolean;
};

/** Hồ sơ, tiến độ và lịch của người đang đăng nhập. */
export function useApp() {
  const token = useToken();
  const { data, error, reload } = useData<AppData>(token ? "/api/app/state" : null);
  const st = useMemo<LearnerState | null>(
    () => (data ? { profile: data.profile, completed: new Map(data.completed), passedTests: new Set(data.passedTests), bestTest: new Map(data.bestTest), badges: new Map(data.badges) } : null),
    [data],
  );
  return { data, st, error, reload, signedIn: !!token };
}
