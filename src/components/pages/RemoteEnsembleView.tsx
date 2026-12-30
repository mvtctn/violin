import { PageTitle } from "@/components/PageTitle";
import type { SongInfo } from "@/content/songs";
import type { TFn } from "@/i18n/dict";
import { RemoteEnsembleClient } from "@/components/RemoteEnsembleClient";

export function RemoteEnsembleView({ songs, t }: { songs: SongInfo[]; t: TFn }) {
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("re.page1")} <span className="text-gradient">{t("re.page2")}</span>
        </PageTitle>
        <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">{t("re.intro")}</p>
      </div>
      <RemoteEnsembleClient songs={songs.map((s) => ({ id: s.id, title: s.title }))} />
    </div>
  );
}
