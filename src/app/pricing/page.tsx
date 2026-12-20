import Link from "next/link";
import { getT } from "@/i18n/server";
import { alternates } from "@/lib/seo";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("prx.title"), alternates: alternates("/pricing") };
}

export default async function PricingPage() {
  const { t } = await getT();
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto max-w-4xl flex-1 px-5 py-16">
        <div className="text-center">
          <h1 className="font-display text-4xl font-bold sm:text-5xl">
            {t("prx.h1")} <span className="text-gradient">{t("prx.h2")}</span>
          </h1>
          <p className="mt-3 text-muted">{t("prx.sub")}</p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="card flex flex-col justify-between p-7">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-teal">Free</div>
              <div className="mt-2 font-display text-4xl font-bold">0 ₫</div>
              <ul className="mt-6 space-y-2.5 text-sm text-cream/85">
                <li>✓ {t("prx.f1")}</li>
                <li>✓ {t("prx.f2")}</li>
                <li>✓ {t("prx.f3")}</li>
                <li>✓ {t("prx.f4")}</li>
              </ul>
            </div>
            <Link href="/login" className="btn btn-ghost mt-8 w-full justify-center">
              {t("prx.startFree")}
            </Link>
          </div>

          <div className="card flex flex-col justify-between border-gold/50 bg-gradient-to-b from-gold/10 to-transparent p-7">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-gold">Premium</div>
              <div className="mt-2 font-display text-4xl font-bold">{t("prx.soon")}</div>
              <ul className="mt-6 space-y-2.5 text-sm text-cream/90">
                <li>✓ {t("prx.p1")}</li>
                <li>✓ {t("prx.p2")}</li>
                <li>✓ {t("prx.p3")}</li>
                <li>✓ {t("prx.p4")}</li>
                <li>✓ {t("prx.p5")}</li>
              </ul>
            </div>
            <button type="button" disabled className="btn btn-gold mt-8 w-full cursor-not-allowed justify-center opacity-75">
              {t("prx.soonBtn")}
            </button>
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-muted">{t("prx.note")}</p>
      </main>
      <PublicFooter />
    </div>
  );
}
