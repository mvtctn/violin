import { getT } from "@/i18n/server";
import { IntonationView } from "@/components/pages/IntonationView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.intonation") };
}

export default async function IntonationPage() {
  const { t } = await getT();
  return <IntonationView t={t} />;
}
