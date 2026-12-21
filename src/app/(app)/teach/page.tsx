import { requireUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { TeachDashboardClient } from "@/components/teach/TeachDashboardClient";

export const dynamic = "force-dynamic";

export default async function TeachPage() {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  return <TeachDashboardClient role={p.role} />;
}
