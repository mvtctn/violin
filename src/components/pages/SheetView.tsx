import { PageTitle } from "@/components/PageTitle";
import type { Song, SongInfo } from "@/content/songs";
import type { TFn } from "@/i18n/dict";
import { InteractiveSheet } from "@/components/audio/InteractiveSheet";

export function SheetView({ songs, initial, t }: { songs: SongInfo[]; initial: Song | null | undefined; t: TFn }) {
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("sh.page1")} <span className="text-gradient">{t("sh.page2")}</span>
        </PageTitle>
        <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">{t("sh.intro")}</p>
      </div>
      {initial && <InteractiveSheet songs={songs} initial={initial} />}
    </div>
  );
}
