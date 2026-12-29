import { requireUser } from "@/lib/auth";
import { getState } from "@/lib/progress";
import { getT } from "@/i18n/server";
import { LearnView } from "@/components/pages/LearnView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("learn.title") };
}

export default async function Learn() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const st = await getState(user.id, user.email, user.name);
  return <LearnView st={st} lang={lang} t={t} />;
}
