import { getT } from "@/i18n/server";
import { TechniquesView } from "@/components/pages/TechniquesView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.techniques") };
}

export default async function TechniquesPage() {
  const { t } = await getT();
  return <TechniquesView t={t} />;
}
