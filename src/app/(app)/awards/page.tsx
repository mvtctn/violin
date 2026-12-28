import { requireUser } from "@/lib/auth";
import { getState } from "@/lib/progress";
import { featureOnFor } from "@/lib/access";
import { badgesFor, levelsFor, rankForLang, ranksFor } from "@/content/localize";
import { getT } from "@/i18n/server";
import { Icon } from "@/components/art/Icons";
import { SaveLink } from "@/components/SaveLink";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.awards") };
}

export default async function AwardsPage() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  const st = await getState(user.id, user.email, user.name);
  const rank = rankForLang(st.profile.xp, lang);
  const ranks = ranksFor(lang);
  const badges = badgesFor(lang);
  const certsOn = await featureOnFor("certificates", st.profile);
  const passedLevels = levelsFor(lang).filter((l) => st.passedTests.has(l.id));
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-4xl font-bold">
          {t("a.title1")} <span className="text-gradient">{t("a.title2")}</span>
        </h1>
        <p className="mt-2 text-muted">{t("a.count", { a: st.badges.size, b: badges.length, xp: st.profile.xp })}</p>
      </div>

      <section className="card p-6">
        <h2 className="mb-5 font-display text-2xl">{t("a.ranks")}</h2>
        <div className="relative flex flex-wrap justify-between gap-4">
          {ranks.map((r, i) => {
            const reached = i <= rank.index;
            return (
              <div key={r.title} className="flex w-24 flex-col items-center text-center">
                <div className={`grid h-14 w-14 place-items-center rounded-full text-xl font-bold transition ${i === rank.index ? "animate-pop bg-gradient-to-br from-gold to-rose text-ink shadow-lg shadow-gold/40" : reached ? "bg-gold/30 text-gold" : "bg-white/5 text-muted"}`}>
                  {i + 1}
                </div>
                <div className={`mt-2 text-xs font-semibold ${reached ? "" : "text-muted"}`}>{r.title}</div>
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

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {badges.map((b) => {
          const at = st.badges.get(b.id);
          return (
            <div key={b.id} className={`card relative overflow-hidden p-5 text-center transition ${at ? "hover:-translate-y-1" : "opacity-40 grayscale"}`}>
              {at && <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(226,180,91,.25),transparent_70%)]" />}
              <div className={`relative mx-auto grid h-20 w-20 place-items-center rounded-full ${at ? "bg-gradient-to-br from-gold/40 to-rose/30 text-gold ring-2 ring-gold/50" : "bg-white/5 text-muted"}`}>
                <Icon name="trophy" className="h-9 w-9" />
              </div>
              <div className="relative mt-3 font-semibold">{b.title}</div>
              <div className="relative text-xs text-muted">{b.desc}</div>
              {at && <div className="relative mt-2 text-[10px] text-gold">{new Date(at).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN")}</div>}
            </div>
          );
        })}
      </section>
    </div>
  );
}
