import { requireAdminPage } from "@/lib/admin-auth";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata = {
  title: "Admin · Violit",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requireAdminPage("overview");
  const envLabel = process.env.NODE_ENV === "production" ? "PRODUCTION" : "DEV";
  return (
    <div className="flex min-h-screen flex-col bg-[#171020] text-[#F6EDDF] lg:flex-row">
      <AdminNav role={role} envLabel={envLabel} />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
