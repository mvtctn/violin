import { getT } from "@/i18n/server";
import { Tuner } from "@/components/audio/Tuner";
import { Fingerboard } from "@/components/MusicArt";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: `${t("tp.title1")} Tuner` };
}

export default async function TunerPage() {
  const { t } = await getT();
  const steps = [1, 2, 3, 4, 5, 6].map((n) => {
    const [title, desc] = t(`tp.s${n}`).split("|");
    return { t: title, d: desc };
  });
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("tp.title1")} <span className="text-gradient">Tuner</span>
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t("tp.intro")}</p>
      </div>
      <Tuner />
      <section>
        <h2 className="mb-4 font-display text-2xl">{t("tp.guide")}</h2>
        <ol className="grid gap-3 md:grid-cols-2">
          {steps.map((s, i) => (
            <li key={i} className="card flex gap-4 p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold font-bold text-ink">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{s.t}</h3>
                <p className="mt-1 text-sm text-cream/80">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="card p-6">
        <h2 className="font-display text-2xl">{t("tp.map")}</h2>
        <p className="mb-4 text-sm text-muted">{t("tp.mapDesc")}</p>
        <Fingerboard showMap className="w-full" />
      </section>
    </div>
  );
}
