import { FeatureOff } from "@/components/FeatureGate";
import { featureOnFor } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { ensureProfile } from "@/lib/progress";

/** Đóng nhận đơn mới, nhưng người đã nộp vẫn xem và rút đơn được. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!CLASSES_OPEN) return <FeatureOff />;
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  if (p.teacher_status === "none" && !(await featureOnFor("teacher_signups", p))) return <FeatureOff />;
  return children;
}
