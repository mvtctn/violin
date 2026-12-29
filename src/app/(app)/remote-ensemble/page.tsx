import { getT } from "@/i18n/server";
import { getSongListFromDb } from "@/lib/songs-db";
import { RemoteEnsembleView } from "@/components/pages/RemoteEnsembleView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.remote") };
}

export default async function RemoteEnsemblePage() {
  const { lang, t } = await getT();
  const songs = await getSongListFromDb(lang);
  return <RemoteEnsembleView songs={songs} t={t} />;
}
