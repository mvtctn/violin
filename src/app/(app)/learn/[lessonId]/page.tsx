import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getState, isLessonUnlocked } from "@/lib/progress";
import { lessonFor } from "@/content/localize";
import { getT } from "@/i18n/server";
import { LessonView } from "@/components/pages/LessonView";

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
  return <LessonView lessonId={lessonId} done={st.completed.has(lessonId)} lang={lang} t={t} />;
}
