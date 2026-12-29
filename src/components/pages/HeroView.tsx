import { PageTitle } from "@/components/PageTitle";
import type { Song, SongInfo } from "@/content/songs";
import type { TFn } from "@/i18n/dict";
import { ViolinHero } from "@/components/audio/ViolinHero";

export function HeroView({ songs, initial, t }: { songs: SongInfo[]; initial: Song | null | undefined; t: TFn }) {
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("hr.title1")} <span className="text-gradient">{t("hr.title2")}</span>
        </PageTitle>
        <p className="mt-2 max-w-2xl text-muted">{t("hr.intro")}</p>
      </div>
      {initial && <ViolinHero songs={songs} initial={initial} />}
    </div>
  );
}
