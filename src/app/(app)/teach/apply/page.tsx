import { requireUser } from "@/lib/auth";
import { TeacherApplyWizard } from "@/components/teach/TeacherApplyWizard";

export const dynamic = "force-dynamic";

export default async function TeacherApplyPage() {
  await requireUser();
  return <TeacherApplyWizard />;
}
