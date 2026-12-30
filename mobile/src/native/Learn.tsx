import { Icon } from "@/components/art/Icons";
import { levelsFor } from "@/content/localize";
import { useLang, useT } from "@/lib/i18n-client";
import type { LearnerState } from "@/lib/progress";
import { isLessonUnlocked, isTestUnlocked, nextLesson } from "@/lib/unlock";
import { Row } from "../ui/List";

/** Lộ trình: mỗi cấp một nhóm, bài học là các hàng. Chỉ bài đang học có màu vàng. */
export function LearnScreen({ st }: { st: LearnerState }) {
  const t = useT();
  const lang = useLang();
  const nx = nextLesson(st);
  const now = nx?.kind === "lesson" ? nx.lesson.id : nx?.kind === "test" ? nx.level.id : null;
  const lock = <Icon name="lock" className="h-4 w-4" strokeWidth={1.75} />;
  return (
    <div>
      <p className="text-sm text-muted">{t("learn.intro")}</p>
      {levelsFor(lang).map((l) => {
        const testOpen = isTestUnlocked(st, l.id);
        const best = st.bestTest.get(l.id);
        const open = l.lessons.some((x) => isLessonUnlocked(st, x.id));
        return (
          <section key={l.id} className="mt-9">
            <div className="flex gap-4">
              <span className={`w-7 font-display ${open ? "text-cream" : "text-muted"}`} style={{ fontSize: 34, lineHeight: "36px" }}>
                {l.order}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-2xl">{l.title}</h2>
                <p className="text-sm text-muted">
                  {l.tier}, {t("d.lessonsOf", { a: l.lessons.filter((x) => st.completed.has(x.id)).length, b: l.lessons.length })}
                </p>
              </div>
            </div>
            <div className="mt-2 divide-y divide-cream/10">
              {l.lessons.map((x) => {
                const done = st.completed.get(x.id);
                if (!isLessonUnlocked(st, x.id)) return <Row key={x.id} label={x.title} tone="muted" value={lock} />;
                return <Row key={x.id} href={`/learn/${x.id}`} label={x.title} tone={x.id === now ? "gold" : "normal"} value={done ? (done.self ? t("learn.practised") : `${done.best_score}%`) : x.id === now ? t("learn.learnNow") : t("l.minutes", { n: x.minutes })} />;
              })}
              {testOpen ? (
                <Row href={`/test/${l.id}`} label={t("learn.test", { n: l.order })} tone={l.id === now ? "gold" : "normal"} value={best != null ? `${best}%` : t("learn.learnNow")} />
              ) : (
                <Row label={t("learn.test", { n: l.order })} tone="muted" value={lock} />
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
