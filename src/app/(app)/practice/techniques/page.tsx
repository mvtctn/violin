import Link from "next/link";
import { getT } from "@/i18n/server";
import { TechniqueLab } from "@/components/audio/TechniqueLab";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.techniques") };
}

export default async function TechniquesPage() {
  const { t } = await getT();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/practice" className="text-xs font-semibold text-[#CFA55B] hover:underline">
          ← {t("nav.practice")}
        </Link>
      </div>
      <h1 className="font-display text-3xl font-bold">{t("nav.techniques")}</h1>
      <TechniqueLab />
    </div>
  );
}
