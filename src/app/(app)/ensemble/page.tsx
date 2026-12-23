import { Suspense } from "react";
import { getSongByIdFromDb, getSongListFromDb } from "@/lib/songs-db";
import { getT } from "@/i18n/server";
import { EnsembleLibrary } from "./library";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.ensemble") };
}

export default async function EnsemblePage({ searchParams }: { searchParams: Promise<{ song?: string | string[] }> }) {
  const [sp, { lang, t }] = await Promise.all([searchParams, getT()]);
  const songs = await getSongListFromDb(lang);
  const initial = (typeof sp.song === "string" ? await getSongByIdFromDb(sp.song, lang) : null) ?? (songs[0] && (await getSongByIdFromDb(songs[0].id, lang)));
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
