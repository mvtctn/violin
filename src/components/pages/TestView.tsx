import Link from "next/link";
import { levelFor, levelsFor } from "@/content/localize";
import type { publicTest } from "@/content/tests";
import type { Lang, TFn } from "@/i18n/dict";
import { TestRunner } from "@/app/(app)/test/[levelId]/test-runner";
import { Icon } from "@/components/art/Icons";

type Props = { levelId: string; questions: NonNullable<ReturnType<typeof publicTest>>; open: boolean; lang: Lang; t: TFn };

/** Bài kiểm tra cuối cấp, hoặc lời nhắc khi chưa học hết cấp. */
export function TestView({ levelId, questions, open, lang, t }: Props) {
  const level = levelFor(levelId, lang)!;
  if (!open)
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
      questions={questions}
      nextHref={nextLevel ? `/learn/${nextLevel.lessons[0].id}` : "/awards"}
      nextLabel={nextLevel ? t("t.openLevel", { n: nextLevel.order, t: nextLevel.title }) : t("t.viewAwards")}
    />
  );
}
