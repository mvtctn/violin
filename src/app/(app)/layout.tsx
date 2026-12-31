import { redirect } from "next/navigation";
import { requireUser, displayName } from "@/lib/auth";
import { sql } from "@/lib/db";
import { BoundedTtlCache, cached } from "@/lib/cache";
import { ensureProfile, vnToday } from "@/lib/progress";
import { rankForLang } from "@/content/localize";
import { getLang } from "@/i18n/server";
import { Nav } from "@/components/Nav";
import { BadgeToast } from "@/components/BadgeToast";
import { ClaimTrial } from "@/components/ClaimTrial";
import { AppMain } from "@/components/AppMain";
import { NoticeBar } from "@/components/NoticeBar";
import { featureOnFor } from "@/lib/access";
import { CLASSES_OPEN } from "@/lib/classes-open";
import type { FlagKey } from "@/lib/flags";
import { inappNotices, siteBanners } from "@/lib/notices";
import { PracticeTimerProvider } from "@/components/practice/PracticeTimerContext";

const gLayout = globalThis as unknown as { __violinPendingGrades?: BoundedTtlCache<number> };
function pendingGradesCache() {
  if (!gLayout.__violinPendingGrades) gLayout.__violinPendingGrades = new BoundedTtlCache<number>(1000, 20_000);
  return gLayout.__violinPendingGrades;
}

export const dynamic = "force-dynamic";

const FEATURE_LINKS: [FlagKey, string][] = [
  ["classes", "/classes"],
  ["classes", "/teach"],
  ["teacher_signups", "/teach/apply"],
  ["remote_ensemble", "/remote-ensemble"],
  ["leaderboard", "/leaderboard"],
  ["posture_coach", "/posture"],
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, lang] = await Promise.all([requireUser(), getLang()]);
  const p = await ensureProfile(user.id, user.email, user.name);
  if (!p.onboarded) redirect("/welcome");
  const streakAlive = p.last_practice_date && (Date.parse(vnToday()) - Date.parse(p.last_practice_date)) / 86400000 <= 1;

  const inGrace =
    p.teacher_status === "pending" &&
    !!p.teacher_grace_until &&
    Date.parse(p.teacher_grace_until) > Date.now();
  const canTeach = CLASSES_OPEN && !p.suspended_at && (p.teacher_status === "approved" || inGrace);

  let pendingGrades = 0;
  if (canTeach) {
    pendingGrades = await cached(pendingGradesCache(), user.id, async () => {
      const rows = await sql()<{ cnt: number }[]>`
        SELECT count(*)::int AS cnt
        FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        JOIN classes c ON c.id = a.class_id
        WHERE s.grade IS NULL
          AND (c.teacher_id = ${user.id} OR EXISTS (
            SELECT 1 FROM class_members cm
            WHERE cm.class_id = c.id AND cm.user_id = ${user.id}
              AND cm.status = 'active' AND (cm.role = 'teacher' OR cm.member_role = 'co_teacher')
          ))`;
      return rows[0]?.cnt ?? 0;
    });
  }

  const en = lang === "en";
  const [banners, inapp, links] = await Promise.all([
    siteBanners(en),
    inappNotices(p.role, en),
    Promise.all(FEATURE_LINKS.map(async ([key, href]) => ((await featureOnFor(key, p)) ? null : href))),
  ]);

  return (
    <PracticeTimerProvider>
      <div className="xl:pl-64">
        <Nav
          name={displayName(user, p.display_name)}
          xp={p.xp}
          streak={streakAlive ? p.streak : 0}
          rank={rankForLang(p.xp, lang).title}
          canTeach={canTeach}
          teacherStatus={CLASSES_OPEN ? p.teacher_status : "none"}
          avatarData={p.avatar_data}
          pendingGrades={pendingGrades}
          hiddenLinks={links.filter((h): h is string => h !== null)}
        />
        <NoticeBar items={[...banners, ...inapp]} />
        <BadgeToast />
        <ClaimTrial />
        <AppMain>{children}</AppMain>
      </div>
    </PracticeTimerProvider>
  );
}
