import { PageTitle } from "@/components/PageTitle";
import type { LearnerState } from "@/lib/progress";
import { badgesFor, levelsFor, rankForLang, ranksFor } from "@/content/localize";
import type { Lang, TFn } from "@/i18n/dict";
import { Icon } from "@/components/art/Icons";
import { SaveLink } from "@/components/SaveLink";

export function AwardsView({ st, certsOn, lang, t }: { st: LearnerState; certsOn: boolean; lang: Lang; t: TFn }) {
  const rank = rankForLang(st.profile.xp, lang);
  const ranks = ranksFor(lang);
  const badges = badgesFor(lang);
  const passedLevels = levelsFor(lang).filter((l) => st.passedTests.has(l.id));
  return (
    <div className="space-y-6">
      <div>
        <PageTitle>
          {t("a.title1")} <span className="text-gradient">{t("a.title2")}</span>
        </PageTitle>
        <p className="mt-1.5 text-sm text-muted sm:text-base">{t("a.count", { a: st.badges.size, b: badges.length, xp: st.profile.xp })}</p>
      </div>

      <section className="card p-5 sm:p-6">
        <h2 className="mb-4 font-display text-lg font-bold sm:text-2xl">{t("a.ranks")}</h2>
        <div className="relative grid grid-cols-4 gap-x-2 gap-y-4 sm:flex sm:justify-between">
          {ranks.map((r, i) => {
            const reached = i <= rank.index;
            return (
              <div key={r.title} className="flex min-w-0 flex-col items-center text-center sm:w-24">
                <div className={`grid h-12 w-12 place-items-center rounded-full text-lg font-bold transition ${i === rank.index ? "animate-pop bg-gold text-ink" : reached ? "bg-gold/30 text-gold" : "bg-white/5 text-muted"}`}>
                  {i + 1}
                </div>
                <div className={`mt-1.5 text-[11px] leading-tight font-semibold sm:text-xs ${reached ? "" : "text-muted"}`}>{r.title}</div>
                <div className="text-[10px] text-muted">{r.xp} XP</div>
              </div>
            );
          })}
        </div>
      </section>

      {passedLevels.length > 0 && certsOn && (
        <section className="card space-y-3 p-6">
          <h2 className="font-display text-2xl text-gold">{lang === "en" ? "PDF Certificates" : "Chứng chỉ tốt nghiệp PDF"}</h2>
          <div className="flex flex-wrap gap-2">
            {passedLevels.map((l) => (
              <SaveLink
                key={l.id}
                name={`violit-${l.id}.pdf`}
                href={`/api/certificates/${l.id}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-gold !py-2 text-xs"
              >
                <Icon name="award" className="h-4 w-4" /> {l.title} (PDF)
              </SaveLink>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {badges.map((b) => {
          const at = st.badges.get(b.id);
          return (
            <div key={b.id} className={`card relative overflow-hidden p-4 text-center transition ${at ? "hover:-translate-y-1" : "opacity-55 grayscale"}`}>
              <div className={`relative mx-auto grid h-14 w-14 place-items-center rounded-full ${at ? "bg-gold/20 text-gold" : "bg-white/5 text-muted"}`}>
                <Icon name="trophy" className="h-7 w-7" />
              </div>
              <div className="relative mt-2.5 text-sm font-semibold">{b.title}</div>
              <div className="relative text-xs text-muted">{b.desc}</div>
              {at && <div className="relative mt-2 text-[10px] text-gold">{new Date(at).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN")}</div>}
            </div>
          );
        })}
      </section>
    </div>
  );
}
