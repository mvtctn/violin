import { PageTitle } from "@/components/PageTitle";
import Link from "next/link";
import type { LearnerState } from "@/lib/progress";
import { isLessonUnlocked, isTestUnlocked } from "@/lib/unlock";
import { levelsFor } from "@/content/localize";
import type { Lang, TFn } from "@/i18n/dict";
import { Icon, IconTile } from "@/components/art/Icons";

/** Thân trang Lộ trình học. */
export function LearnView({ st, lang, t }: { st: Pick<LearnerState, "completed" | "passedTests" | "bestTest">; lang: Lang; t: TFn }) {
  const levels = levelsFor(lang);
  return (
    <div>
      <PageTitle>{t("learn.title")}</PageTitle>
      <p className="mt-1.5 mb-6 text-sm text-muted sm:text-base">{t("learn.intro")}</p>
      <div className="space-y-8">
        {levels.map((lvl) => {
          const testOpen = isTestUnlocked(st, lvl.id);
          const passed = st.passedTests.has(lvl.id);
          const best = st.bestTest.get(lvl.id);
          return (
            <section key={lvl.id} className="relative">
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl font-display text-2xl font-bold" style={{ background: lvl.color + "30", color: `color-mix(in srgb, ${lvl.color} 55%, var(--color-cream))` }}>
                  {lvl.order}
                </span>
                <div>
                  <div className="text-xs font-semibold" style={{ color: `color-mix(in srgb, ${lvl.color} 55%, var(--color-cream))` }}>
                    {t("learn.level", { n: lvl.order, tier: lvl.tier })}
                  </div>
                  <h2 className="font-display text-xl font-bold sm:text-2xl">{lvl.title}</h2>
                </div>
                <p className="w-full text-sm text-muted">{lvl.description}</p>
              </div>
              <div className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lvl.lessons.map((ls, k) => {
                  const done = st.completed.has(ls.id);
                  const open = isLessonUnlocked(st, ls.id);
                  const inner = (
                    <>
                      {open ? (
                        <IconTile emoji={ls.icon} color={lvl.color} />
                      ) : (
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/5 text-muted">
                          <Icon name="lock" className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex min-h-6 items-center justify-between gap-2">
                          <span className="text-xs text-muted">
                            {t("learn.lessonN", { n: k + 1 })} · {t("l.minutes", { n: ls.minutes })}
                          </span>
                          {done ? (
                            <span className="chip shrink-0 !bg-teal/25">
                              <Icon name="check" className="h-3 w-3" /> {st.completed.get(ls.id)!.self ? t("learn.practised") : `${st.completed.get(ls.id)!.best_score}%`}
                            </span>
                          ) : open ? (
                            <span className="chip shrink-0 !bg-gold !text-ink">{t("learn.learnNow")}</span>
                          ) : null}
                        </div>
                        <h3 className="mt-0.5 font-semibold">{ls.title}</h3>
                        <p className="mt-0.5 text-sm text-muted">{ls.summary}</p>
                      </div>
                    </>
                  );
                  return open ? (
                    <Link key={ls.id} href={`/learn/${ls.id}`} className="card flex items-start gap-3.5 p-4 transition hover:-translate-y-0.5 hover:border-gold/40" style={done ? { borderColor: lvl.color + "55" } : undefined}>
                      {inner}
                    </Link>
                  ) : (
                    <div key={ls.id} className="card flex items-start gap-3.5 p-4 opacity-60">
                      {inner}
                    </div>
                  );
                })}
                {testOpen ? (
                  <Link href={`/test/${lvl.id}`} className="card flex items-center gap-3.5 p-4 transition hover:-translate-y-0.5" style={{ borderColor: lvl.color + "88", background: lvl.color + "1a" }}>
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: lvl.color + "30", color: `color-mix(in srgb, ${lvl.color} 55%, var(--color-cream))` }}>
                      <Icon name={passed ? "trophy" : "flag"} className="h-6 w-6" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">{t("learn.test", { n: lvl.order })}</h3>
                    <p className="text-sm text-muted">{passed ? t("learn.testPassed", { b: best ?? 0 }) : best != null ? t("learn.testBest", { b: best }) : t("learn.testNeed")}</p>
                    </div>
                  </Link>
                ) : (
                  <div className="card flex items-center gap-3.5 p-4 opacity-60">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/5 text-muted">
                      <Icon name="lock" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold">{t("learn.test", { n: lvl.order })}</h3>
                    <p className="text-sm text-muted">{t("learn.testLocked")}</p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
