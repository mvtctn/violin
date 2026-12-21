import { AdminTeachersClient } from "@/components/admin/AdminTeachersClient";
import { requireAdminPage } from "@/lib/admin-auth";

export default async function AdminTeachersRoutePage() {
  await requireAdminPage("teachers:review");
  return <AdminTeachersClient />;
}
