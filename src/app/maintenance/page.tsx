import { redirect } from "next/navigation";
import { StatusPage } from "@/components/StatusPage";
import { getT } from "@/i18n/server";
import { isMaintenanceMode } from "@/lib/flags";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function MaintenancePage() {
  const [m, { lang, t }] = await Promise.all([isMaintenanceMode(), getT()]);
  if (!m.on) redirect("/dashboard");
  const custom = lang === "en" ? m.messageEn : m.messageVi;
  return <StatusPage title={t("st.maintTitle")} text={custom?.trim() || t("st.maintText")} retry />;
}
