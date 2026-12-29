import { getT } from "@/i18n/server";
import { TunerView } from "@/components/pages/TunerView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: `${t("tp.title1")} Tuner` };
}

export default async function TunerPage() {
  const { t } = await getT();
  return <TunerView t={t} />;
}
