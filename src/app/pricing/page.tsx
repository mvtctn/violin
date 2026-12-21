import Link from "next/link";
import { getT } from "@/i18n/server";
import { alternates } from "@/lib/seo";
import { sql } from "@/lib/db";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";

export const revalidate = 60;

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("prx.title"), alternates: alternates("/pricing") };
}

type PlanRow = {
  code: string;
  name_vi: string;
  name_en: string;
  desc_vi: string;
  desc_en: string;
  price_vnd: number;
  price_usd_cents: number;
  interval: string;
  features: string[];
};

export default async function PricingPage() {
  const { lang, t } = await getT();
  const en = lang === "en";
  let dbPlans: PlanRow[] = [];
  try {
    dbPlans = await sql()<PlanRow[]>`
      SELECT code, name_vi, name_en, desc_vi, desc_en, price_vnd, price_usd_cents, interval, features
      FROM plans WHERE active = true ORDER BY sort_order ASC, code ASC`;
  } catch {
    dbPlans = [];
  }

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
          {dbPlans.length > 0 ? (
            dbPlans.map((p) => {
              const isFree = p.price_vnd === 0 && p.price_usd_cents === 0;
              const priceLabel = isFree
                ? en
                  ? "$0"
                  : "0 ₫"
                : en
                  ? `$${(p.price_usd_cents / 100).toFixed(2)}/${p.interval}`
                  : `${p.price_vnd.toLocaleString("vi-VN")} ₫/${p.interval === "month" ? "tháng" : p.interval === "year" ? "năm" : "lần"}`;
              return (
                <div key={p.code} className={`card flex flex-col justify-between p-7 ${isFree ? "" : "border-[#CFA55B]/50"}`}>
                  <div>
                    <div className={`text-xs font-semibold uppercase tracking-widest ${isFree ? "text-[#5FB3A1]" : "text-[#CFA55B]"}`}>
                      {en ? p.name_en : p.name_vi}
                    </div>
                    <div className="mt-2 font-display text-4xl font-bold tabular-nums">{priceLabel}</div>
                    <p className="mt-3 text-sm text-cream/85">{en ? p.desc_en : p.desc_vi}</p>
                    {p.features?.length > 0 && (
                      <ul className="mt-5 space-y-2 text-sm text-cream/85">
                        {p.features.map((f) => (
                          <li key={f}>✓ {f.replaceAll("_", " ")}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {isFree ? (
                    <Link href="/login" className="btn btn-ghost mt-8 w-full justify-center">
                      {t("prx.startFree")}
                    </Link>
                  ) : (
                    <button type="button" disabled className="btn btn-gold mt-8 w-full cursor-not-allowed justify-center opacity-75">
                      {t("prx.soonBtn")}
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <>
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
              <div className="card flex flex-col justify-between border-[#CFA55B]/50 p-7">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-widest text-[#CFA55B]">Premium</div>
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
            </>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-muted">{t("prx.note")}</p>
      </main>
      <PublicFooter />
    </div>
  );
}
