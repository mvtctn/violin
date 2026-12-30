import { PageTitle } from "@/components/PageTitle";
import Link from "next/link";
import type { TFn } from "@/i18n/dict";
import { TechniqueLab } from "@/components/audio/TechniqueLab";

export function TechniquesView({ t }: { t: TFn }) {
  return (
    <div className="space-y-4">
      <div data-web-only className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/practice" className="text-xs font-semibold text-[#CFA55B] hover:underline">
          ← {t("nav.practice")}
        </Link>
      </div>
      <PageTitle className="font-display text-3xl font-bold">{t("nav.techniques")}</PageTitle>
      <TechniqueLab />
    </div>
  );
}
