import { getT } from "@/i18n/server";
import { getSongListFromDb } from "@/lib/songs-db";
import { RemoteEnsembleClient } from "@/components/RemoteEnsembleClient";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.remote") };
}

export default async function RemoteEnsemblePage() {
  const { lang, t } = await getT();
  const songs = await getSongListFromDb(lang);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("re.page1")} <span className="text-gradient">{t("re.page2")}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t("re.intro")}</p>
      </div>
      <RemoteEnsembleClient songs={songs.map((s) => ({ id: s.id, title: s.title }))} />
    </div>
  );
}
