import { getT } from "@/i18n/server";
import { getSongsFromDb } from "@/lib/songs-db";
import { InteractiveSheet } from "@/components/audio/InteractiveSheet";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.sheet") };
}

export default async function SheetPage() {
  const [{ lang, t }, songs] = await Promise.all([getT(), getSongsFromDb()]);
  const localized = lang === "en" ? await getSongsFromDb("en") : songs;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("sh.page1")} <span className="text-gradient">{t("sh.page2")}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t("sh.intro")}</p>
      </div>
      <InteractiveSheet songs={localized} />
    </div>
  );
}
