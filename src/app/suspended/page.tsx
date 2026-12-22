import { redirect } from "next/navigation";
import { StatusPage } from "@/components/StatusPage";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function SuspendedPage() {
  const [user, { t }] = await Promise.all([getCurrentUser(), getT()]);
  if (!user) redirect("/login");
  const [p] = await sql()<{ suspended_at: string | null }[]>`SELECT suspended_at::text FROM profiles WHERE user_id = ${user.id}`;
  if (!p?.suspended_at) redirect("/dashboard");
  return <StatusPage title={t("st.suspTitle")} text={t("st.suspText")} />;
}
