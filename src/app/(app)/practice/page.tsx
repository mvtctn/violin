import { getT } from "@/i18n/server";
import { Metronome, PracticeTimer, RecordingsPanel } from "./tools";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.practice") };
}

export default async function PracticePage() {
  const { t } = await getT();
  return (
    <div>
      <h1 className="font-display text-4xl font-bold">
        {t("p.title1")} <span className="text-gradient">{t("p.title2")}</span>
      </h1>
      <p className="mt-2 mb-6 text-muted">{t("p.intro")}</p>
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <PracticeTimer />
          <Metronome />
        </div>
        <RecordingsPanel />
      </div>
    </div>
  );
}
