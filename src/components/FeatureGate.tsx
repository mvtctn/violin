import Link from "next/link";
import { getT } from "@/i18n/server";
import { featureOnFor } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import type { FlagKey } from "@/lib/flags";
import { ensureProfile } from "@/lib/progress";
import { Icon } from "@/components/art/Icons";

export async function FeatureOff() {
  const { t } = await getT();
  return (
    <div className="card mx-auto mt-10 max-w-lg space-y-3 p-8 text-center">
      <Icon name="bell" className="mx-auto h-8 w-8 text-gold" />
      <h1 className="font-display text-2xl font-bold">{t("ft.offTitle")}</h1>
      <p className="text-sm text-muted">{t("ft.offText")}</p>
      <Link href="/dashboard" className="btn btn-gold">
        {t("nav.dashboard")}
      </Link>
    </div>
  );
}

/** Chặn cả nhóm trang khi quản trị viên tắt tính năng. API tương ứng do `guard` chặn. */
export async function FeatureGate({ feature, children }: { feature: FlagKey; children: React.ReactNode }) {
  const user = await requireUser();
  const p = await ensureProfile(user.id, user.email, user.name);
  return (await featureOnFor(feature, p)) ? children : <FeatureOff />;
}
