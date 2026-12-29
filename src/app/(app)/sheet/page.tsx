import { getT } from "@/i18n/server";
import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { SheetView } from "@/components/pages/SheetView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.sheet") };
}

export default async function SheetPage() {
  const { lang, t } = await getT();
  const songs = await getSongListFromDb(lang);
  const initial = songs[0] && (await getSongByIdFromDb(songs[0].id, lang));
  return <SheetView songs={songs} initial={initial} t={t} />;
}
