import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getState, isLessonUnlocked } from "@/lib/progress";
import { allLessonsFor, lessonFor, levelFor } from "@/content/localize";
import { getT } from "@/i18n/server";
import { LessonPlayer } from "@/components/LessonPlayer";

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lang, t } = await getT();
  const l = lessonFor((await params).lessonId, lang);
  return { title: l?.title ?? t("s.k.lesson") };
}

export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const [{ lessonId }, { lang, t }] = await Promise.all([params, getT()]);
  const lesson = lessonFor(lessonId, lang);
  if (!lesson) notFound();
  const user = await requireUser();
  const st = await getState(user.id, user.email, user.name);
  if (!isLessonUnlocked(st, lessonId)) redirect("/learn");
  const level = levelFor(lesson.levelId, lang)!;
  const all = allLessonsFor(lang);
  const idx = all.findIndex((l) => l.id === lessonId);
  const next = all[idx + 1];
  const isLastOfLevel = level.lessons[level.lessons.length - 1].id === lessonId;
  const nextHref = isLastOfLevel ? `/test/${level.id}` : next ? `/learn/${next.id}` : null;
  const nextLabel = isLastOfLevel ? t("l.testLevel", { n: level.order }) : next ? t("l.next", { t: next.title }) : "";
  const { levelId: _l, ...plain } = lesson;
  void _l;
  return <LessonPlayer lesson={plain} levelTitle={t("l.levelTag", { n: level.order, t: level.title })} levelColor={level.color} nextHref={nextHref} nextLabel={nextLabel} alreadyDone={st.completed.has(lessonId)} />;
}
