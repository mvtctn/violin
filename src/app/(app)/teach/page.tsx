import { requireUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { sql } from "@/lib/db";
import { featureOnFor } from "@/lib/access";
import { FeatureOff } from "@/components/FeatureGate";
import { TeachDashboardClient } from "@/components/teach/TeachDashboardClient";

export const dynamic = "force-dynamic";

export default async function TeachPage() {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  if (!(await featureOnFor("classes", p))) return <FeatureOff />;
  const inGrace =
    p.teacher_status === "pending" &&
    !!p.teacher_grace_until &&
    Date.parse(p.teacher_grace_until) > Date.now();
  const canTeach = !p.suspended_at && (p.teacher_status === "approved" || inGrace);

  const [latestApp] = await sql()<{
    status: string;
    submitted_at: string | null;
    decision_reason: string | null;
  }[]>`
    SELECT status, submitted_at::text, decision_reason
    FROM teacher_applications
    WHERE user_id = ${user.id}
    ORDER BY updated_at DESC LIMIT 1`;

  return (
    <TeachDashboardClient
      canTeach={canTeach}
      teacherStatus={p.teacher_status}
      teacherGraceUntil={p.teacher_grace_until}
      latestApp={latestApp ?? null}
    />
  );
}
