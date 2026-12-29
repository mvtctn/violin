import { PageTitle } from "@/components/PageTitle";
import type { TFn } from "@/i18n/dict";
import { IntonationDrone } from "@/components/audio/IntonationDrone";

export function IntonationView({ t }: { t: TFn }) {
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("dr.page1")} <span className="text-gradient">{t("dr.page2")}</span>
        </PageTitle>
        <p className="mt-2 max-w-2xl text-muted">{t("dr.intro")}</p>
      </div>
      <IntonationDrone />
      <div className="card space-y-2 p-6 text-sm text-cream/85">
        <h2 className="font-display text-xl text-gold">{t("dr.guideTitle")}</h2>
        <p>{t("dr.guide1")}</p>
        <p>{t("dr.guide2")}</p>
        <p>{t("dr.guide3")}</p>
      </div>
    </div>
  );
}
