import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getState, isTestUnlocked } from "@/lib/progress";
import { levelFor } from "@/content/localize";
import { publicTest } from "@/content/tests";
import { getT } from "@/i18n/server";
import { TestView } from "@/components/pages/TestView";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("s.k.test") };
}

export default async function TestPage({ params }: { params: Promise<{ levelId: string }> }) {
  const [{ levelId }, { lang, t }] = await Promise.all([params, getT()]);
  const level = levelFor(levelId, lang);
  const qs = publicTest(levelId, lang);
  if (!level || !qs) notFound();
  const user = await requireUser();
  const st = await getState(user.id, user.email, user.name);
  return <TestView levelId={levelId} questions={qs} open={isTestUnlocked(st, levelId)} lang={lang} t={t} />;
}
