import { PageTitle } from "@/components/PageTitle";
import { Suspense } from "react";
import type { Song, SongInfo } from "@/content/songs";
import type { TFn } from "@/i18n/dict";
import { EnsembleLibrary } from "@/app/(app)/ensemble/library";

export function EnsembleView({ songs, initial, t }: { songs: SongInfo[]; initial: Song | null | undefined; t: TFn }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* data-app-roomy: ứng dụng điện thoại bỏ dòng này trên màn hình thấp, vì thanh đầu trang đã có tên */}
      <div data-app-roomy className="mb-2 flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <PageTitle className="font-display truncate text-xl font-bold sm:text-2xl">
            {t("e.title1")} <span className="text-gradient">{t("e.title2")}</span>
          </PageTitle>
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
