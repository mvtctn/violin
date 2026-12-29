import { notFound } from "next/navigation";
import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { getT } from "@/i18n/server";
import { EnsembleView } from "@/components/pages/EnsembleView";

type Props = { params: Promise<{ song?: string[] }> };

export async function generateMetadata({ params }: Props) {
  const [{ song: slug }, { lang, t }] = await Promise.all([params, getT()]);
  const song = slug && (await getSongByIdFromDb(slug[0], lang));
  return { title: song ? `${song.title} – ${t("nav.ensemble")}` : t("nav.ensemble") };
}

/** `/ensemble` là cả kho nhạc, `/ensemble/<mã bài>` mở sẵn một bài. */
export default async function EnsemblePage({ params }: Props) {
  const [{ song: slug }, { lang, t }] = await Promise.all([params, getT()]);
  const songs = await getSongListFromDb(lang);
  if (slug && (slug.length > 1 || !songs.some((s) => s.id === slug[0]))) notFound();
  const initialId = slug?.[0] ?? songs[0]?.id;
  const initial = initialId ? await getSongByIdFromDb(initialId, lang) : null;
  return <EnsembleView songs={songs} initial={initial} t={t} />;
}
