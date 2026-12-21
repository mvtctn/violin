import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { AdminTeachersClient } from "@/components/admin/AdminTeachersClient";

export const dynamic = "force-dynamic";

export default async function AdminTeachersPage() {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  if (!p.is_admin) notFound();
  return <AdminTeachersClient />;
}
