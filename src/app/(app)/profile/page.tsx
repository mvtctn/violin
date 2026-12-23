import { AnalyticsSettingsButton } from "@/components/analytics/Analytics";
import { gaId } from "@/components/analytics/AnalyticsGate";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ensureProfile, practiceHistory } from "@/lib/progress";
import { getT } from "@/i18n/server";
import { ProfileForm } from "./form";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.profile") };
}

export default async function ProfilePage() {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  const db = sql();

  const [lpCnt, bdCnt, ctCnt, history, tpRows, classRows, activeOwned] = await Promise.all([
    db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM lesson_progress WHERE user_id = ${user.id} AND status = 'completed'`,
    db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM achievements WHERE user_id = ${user.id}`,
    db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM certificates WHERE user_id = ${user.id}`,
    practiceHistory(user.id, 84),
    db<{ headline: string | null; experience_years: number | null; teaching_levels: string[]; languages: string[]; contact_note: string | null; verified: boolean }[]>`
      SELECT headline, experience_years, teaching_levels, languages, contact_note, verified
      FROM teacher_profiles WHERE user_id = ${user.id}`,
    db<{ id: string; name: string; role: string; status: string; teacher_name: string; pending_assignments: number }[]>`
      SELECT
        c.id, c.name, cm.role, cm.status,
        COALESCE(NULLIF(trim(tp.display_name), ''), 'Violinist') AS teacher_name,
        0::int AS pending_assignments
      FROM class_members cm
      JOIN classes c ON c.id = cm.class_id
      JOIN profiles tp ON tp.user_id = c.teacher_id
      WHERE cm.user_id = ${user.id} AND cm.status IN ('active', 'pending')
      ORDER BY cm.joined_at DESC`,
    db<{ cnt: number }[]>`SELECT count(*)::int AS cnt FROM classes WHERE teacher_id = ${user.id} AND archived_at IS NULL`,
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <ProfileForm
        profile={p}
        email={user.email ?? ""}
        lessonsDone={lpCnt[0]?.cnt ?? 0}
        badgesCount={bdCnt[0]?.cnt ?? 0}
        certsCount={ctCnt[0]?.cnt ?? 0}
        history={history}
        teacherProfile={tpRows[0] ?? null}
        studentClasses={classRows}
        activeOwnedClasses={activeOwned[0]?.cnt ?? 0}
      />
      {gaId() && !p.is_minor && <AnalyticsSettingsButton className="mt-6 text-sm text-muted underline hover:text-gold" />}
    </div>
  );
}
