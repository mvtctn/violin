import { PageTitle } from "@/components/PageTitle";
import type { TFn } from "@/i18n/dict";
import { Tuner } from "@/components/audio/Tuner";
import { Fingerboard } from "@/components/MusicArt";

export function TunerView({ t }: { t: TFn }) {
  const steps = [1, 2, 3, 4, 5, 6].map((n) => {
    const [title, desc] = t(`tp.s${n}`).split("|");
    return { t: title, d: desc };
  });
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("tp.title1")} <span className="text-gradient">Tuner</span>
        </PageTitle>
        <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">{t("tp.intro")}</p>
      </div>
      <Tuner />
      <section>
        <h2 className="mb-3 font-display text-lg font-bold sm:text-2xl">{t("tp.guide")}</h2>
        <ol className="grid gap-3 md:grid-cols-2">
          {steps.map((s, i) => (
            <li key={i} className="card flex gap-3.5 p-4">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold/20 text-sm font-bold text-gold">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{s.t}</h3>
                <p className="mt-1 text-sm text-cream/80">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="card p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold sm:text-2xl">{t("tp.map")}</h2>
        <p className="mb-4 text-sm text-muted">{t("tp.mapDesc")}</p>
        <Fingerboard showMap className="w-full" />
      </section>
    </div>
  );
}
