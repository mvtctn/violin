import { requireUser } from "@/lib/auth";
import { getState } from "@/lib/progress";
import { featureOnFor } from "@/lib/access";
import { getT } from "@/i18n/server";
import { AwardsView } from "@/components/pages/AwardsView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.awards") };
}

export default async function AwardsPage() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const st = await getState(user.id, user.email, user.name);
  const certsOn = await featureOnFor("certificates", st.profile);
  return <AwardsView st={st} certsOn={certsOn} lang={lang} t={t} />;
}
