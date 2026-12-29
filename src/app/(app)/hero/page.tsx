import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { getT } from "@/i18n/server";
import { HeroView } from "@/components/pages/HeroView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.hero") };
}

export default async function HeroPage() {
  const { lang, t } = await getT();
  const songs = await getSongListFromDb(lang);
  const first = songs[1] ?? songs[0];
  const initial = first && (await getSongByIdFromDb(first.id, lang));
  return <HeroView songs={songs} initial={initial} t={t} />;
}
