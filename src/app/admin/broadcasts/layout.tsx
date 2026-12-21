import { requireAdminPage } from "@/lib/admin-auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireAdminPage("broadcasts:write");
  return children;
}
