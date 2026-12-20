import { songsFor } from "@/content/localize";
import { getT } from "@/i18n/server";
import { EnsembleLibrary } from "./library";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.ensemble") };
}

export default async function EnsemblePage() {
  const { lang, t } = await getT();
  return (
    <div>
      <h1 className="font-display text-4xl font-bold">
        {t("e.title1")} <span className="text-gradient">{t("e.title2")}</span>
      </h1>
      <p className="mt-2 mb-6 max-w-2xl text-muted">{t("e.intro")}</p>
      <EnsembleLibrary songs={songsFor(lang)} />
    </div>
  );
}
