import { allLessonsFor, lessonFor, levelFor } from "@/content/localize";
import type { Lang, TFn } from "@/i18n/dict";
import { LessonPlayer } from "@/components/LessonPlayer";

/** Một bài học và nút sang bài sau. */
export function LessonView({ lessonId, done, lang, t }: { lessonId: string; done: boolean; lang: Lang; t: TFn }) {
  const lesson = lessonFor(lessonId, lang)!;
  const level = levelFor(lesson.levelId, lang)!;
  const all = allLessonsFor(lang);
  const idx = all.findIndex((l) => l.id === lessonId);
  const next = all[idx + 1];
  const isLastOfLevel = level.lessons[level.lessons.length - 1].id === lessonId;
  const nextHref = isLastOfLevel ? `/test/${level.id}` : next ? `/learn/${next.id}` : null;
  const nextLabel = isLastOfLevel ? t("l.testLevel", { n: level.order }) : next ? t("l.next", { t: next.title }) : "";
  const { levelId: _l, ...plain } = lesson;
  void _l;
  return <LessonPlayer lesson={plain} levelTitle={t("l.levelTag", { n: level.order, t: level.title })} levelColor={level.color} nextHref={nextHref} nextLabel={nextLabel} alreadyDone={done} />;
}
