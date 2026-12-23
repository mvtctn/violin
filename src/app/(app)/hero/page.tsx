import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { getT } from "@/i18n/server";
import { ViolinHero } from "@/components/audio/ViolinHero";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.hero") };
}

export default async function HeroPage() {
  const { lang, t } = await getT();
  const songs = await getSongListFromDb(lang);
  const first = songs[1] ?? songs[0];
  const initial = first && (await getSongByIdFromDb(first.id, lang));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("hr.title1")} <span className="text-gradient">{t("hr.title2")}</span>
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t("hr.intro")}</p>
      </div>
      {initial && <ViolinHero songs={songs} initial={initial} />}
    </div>
  );
}
