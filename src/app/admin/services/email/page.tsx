import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { AdminEmailClient } from "@/components/admin/AdminEmailClient";

export const dynamic = "force-dynamic";

export default async function AdminEmailPage() {
  const { role } = await requireAdminPage("overview");
  if (!["owner", "admin", "support"].includes(role)) notFound();
  return <AdminEmailClient />;
}
