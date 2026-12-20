import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getState, isTestUnlocked } from "@/lib/progress";
import { levelFor, levelsFor } from "@/content/localize";
import { publicTest } from "@/content/tests";
import { getT } from "@/i18n/server";
import { TestRunner } from "./test-runner";
import { Icon } from "@/components/art/Icons";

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
  if (!isTestUnlocked(st, levelId))
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/5 text-muted">
          <Icon name="lock" className="h-7 w-7" />
        </span>
        <h1 className="mt-3 font-display text-2xl">{t("t.lockedTitle")}</h1>
        <p className="mt-2 text-muted">{t("t.lockedDesc", { n: level.order })}</p>
        <Link href="/learn" className="btn btn-gold mt-6">
          {t("l.backPath")}
        </Link>
      </div>
    );
  const nextLevel = levelsFor(lang).find((l) => l.order === level.order + 1);
  return (
    <TestRunner
      levelId={levelId}
      title={t("t.title", { n: level.order, t: level.title })}
      color={level.color}
      questions={qs}
      nextHref={nextLevel ? `/learn/${nextLevel.lessons[0].id}` : "/awards"}
      nextLabel={nextLevel ? t("t.openLevel", { n: nextLevel.order, t: nextLevel.title }) : t("t.viewAwards")}
    />
  );
}
