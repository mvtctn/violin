import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { getT } from "@/i18n/server";
import { EnsembleLibrary } from "../library";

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
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="font-display truncate text-xl font-bold sm:text-2xl">
            {t("e.title1")} <span className="text-gradient">{t("e.title2")}</span>
          </h1>
          <span
            className="hidden cursor-help rounded-full border border-white/15 px-1.5 text-[11px] font-semibold text-muted sm:inline-flex"
            title={t("e.intro")}
            aria-label={t("e.intro")}
          >
            i
          </span>
        </div>
        <span className="shrink-0 text-xs text-muted tabular-nums">
          {t("e.countSongs", { n: songs.length })}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <Suspense fallback={<div className="card h-full animate-pulse" />}>
          {initial && <EnsembleLibrary songs={songs} initial={initial} />}
        </Suspense>
      </div>
    </div>
  );
}
