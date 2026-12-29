import { Redirect, useLocalSearchParams } from "expo-router";
import { LessonView } from "@/components/pages/LessonView";
import { lessonFor } from "@/content/localize";
import { useLang, useT } from "@/lib/i18n-client";
import { isLessonUnlocked } from "@/lib/unlock";
import { useApp } from "~/lib/app-state";
import { shortTitle } from "~/ui/titles";
import { Screen, Waiting } from "~/ui/Screen";

export default function Lesson() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const { st, error, reload } = useApp();
  const lang = useLang();
  const t = useT();
  const lesson = lessonFor(lessonId, lang);
  if (!lesson || (st && !isLessonUnlocked(st, lessonId))) return <Redirect href="/learn" />;
  return <Screen name="learn" tab={false} title={shortTitle(lesson.title)}>{st ? <LessonView key={lessonId} lessonId={lessonId} done={st.completed.has(lessonId)} lang={lang} t={t} /> : <Waiting error={error} retry={reload} />}</Screen>;
}
