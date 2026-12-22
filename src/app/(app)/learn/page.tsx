import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getState, isLessonUnlocked, isTestUnlocked } from "@/lib/progress";
import { levelsFor } from "@/content/localize";
import { getT } from "@/i18n/server";
import { Icon, IconTile } from "@/components/art/Icons";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("learn.title") };
}

export default async function Learn() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const st = await getState(user.id, user.email, user.name);
  const levels = levelsFor(lang);
  return (
    <div>
      <h1 className="font-display text-4xl font-bold">{t("learn.title")}</h1>
      <p className="mt-2 mb-8 text-muted">{t("learn.intro")}</p>
      <div className="space-y-10">
        {levels.map((lvl) => {
          const testOpen = isTestUnlocked(st, lvl.id);
          const passed = st.passedTests.has(lvl.id);
          const best = st.bestTest.get(lvl.id);
          return (
            <section key={lvl.id} className="relative">
              <div className="mb-4 flex flex-wrap items-end gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl font-display text-2xl font-bold" style={{ background: lvl.color + "30", color: `color-mix(in srgb, ${lvl.color} 55%, var(--color-cream))` }}>
                  {lvl.order}
                </span>
                <div>
                  <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: `color-mix(in srgb, ${lvl.color} 55%, var(--color-cream))` }}>
                    {t("learn.level", { n: lvl.order, tier: lvl.tier })}
                  </div>
                  <h2 className="font-display text-2xl">{lvl.title}</h2>
                </div>
                <p className="w-full text-sm text-muted">{lvl.description}</p>
              </div>
              <div className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lvl.lessons.map((ls, k) => {
                  const done = st.completed.has(ls.id);
                  const open = isLessonUnlocked(st, ls.id);
                  const inner = (
                    <>
                      <div className="flex items-start justify-between">
                        {open ? (
                          <IconTile emoji={ls.icon} color={lvl.color} />
                        ) : (
                          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-muted">
                            <Icon name="lock" className="h-5 w-5" />
                          </span>
                        )}
                        {done ? <span className="chip !bg-teal/25">✓ {st.completed.get(ls.id)!.self ? t("learn.practised") : `${st.completed.get(ls.id)!.best_score}%`}</span> : open ? <span className="chip !bg-gold !text-ink">{t("learn.learnNow")}</span> : null}
                      </div>
                      <div className="mt-3 text-xs text-muted">{t("learn.lessonN", { n: k + 1 })}</div>
                      <h3 className="font-semibold">{ls.title}</h3>
                      <p className="mt-1 text-sm text-muted">{ls.summary}</p>
                      <div className="mt-3 inline-flex items-center gap-1 text-xs text-muted">
                        <Icon name="clock" className="h-3.5 w-3.5" /> {t("l.minutes", { n: ls.minutes })}
                      </div>
                    </>
                  );
                  return open ? (
                    <Link key={ls.id} href={`/learn/${ls.id}`} className="card p-5 transition hover:-translate-y-0.5 hover:border-gold/40" style={done ? { borderColor: lvl.color + "55" } : undefined}>
                      {inner}
                    </Link>
                  ) : (
                    <div key={ls.id} className="card p-5 opacity-45">
                      {inner}
                    </div>
                  );
                })}
                {testOpen ? (
                  <Link href={`/test/${lvl.id}`} className="card flex flex-col justify-center p-5 transition hover:-translate-y-0.5" style={{ borderColor: lvl.color + "88", background: lvl.color + "1a" }}>
                    <span className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: lvl.color + "30", color: `color-mix(in srgb, ${lvl.color} 55%, var(--color-cream))` }}>
                      <Icon name={passed ? "trophy" : "flag"} className="h-6 w-6" />
                    </span>
                    <h3 className="mt-3 font-semibold">{t("learn.test", { n: lvl.order })}</h3>
                    <p className="text-sm text-muted">{passed ? t("learn.testPassed", { b: best ?? 0 }) : best != null ? t("learn.testBest", { b: best }) : t("learn.testNeed")}</p>
                  </Link>
                ) : (
                  <div className="card flex flex-col justify-center p-5 opacity-40">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-muted">
                      <Icon name="lock" className="h-5 w-5" />
                    </span>
                    <h3 className="mt-3 font-semibold">{t("learn.test", { n: lvl.order })}</h3>
                    <p className="text-sm text-muted">{t("learn.testLocked")}</p>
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
