import Link from "next/link";
import { CLASSES_OPEN } from "@/lib/classes-open";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { BoundedTtlCache, cached } from "@/lib/cache";
import { getT } from "@/i18n/server";
import { badgesFor, rankForLang } from "@/content/localize";
import { PublicFooter, PublicHeader } from "@/components/PublicShell";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return {
    title: `@${handle} · Violit`,
    robots: { index: false, follow: false },
  };
}

type PublicProfileBundle = {
  p: {
    user_id: string;
    display_name: string;
    role: string;
    avatar_data: string | null;
    bio: string | null;
    xp: number;
    streak: number;
    is_minor: boolean;
    public_profile: boolean;
    show_certificates: boolean;
  };
  badges: { badge_id: string }[];
  teacher: { headline: string | null; experience_years: number | null; teaching_levels: string[]; languages: string[]; verified: boolean }[];
  certs: { code: string; level_id: string }[];
};

const gPub = globalThis as unknown as { __violinPublicProfileCache?: BoundedTtlCache<PublicProfileBundle | null> };
function publicProfileCache() {
  if (!gPub.__violinPublicProfileCache) gPub.__violinPublicProfileCache = new BoundedTtlCache<PublicProfileBundle | null>(2000, 30_000);
  return gPub.__violinPublicProfileCache;
}

export default async function PublicProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const [{ handle }, { lang, t }] = await Promise.all([params, getT()]);
  const normHandle = handle.toLowerCase();
  const bundle = await cached(publicProfileCache(), normHandle, async () => {
    const db = sql();
    const [p] = await db<PublicProfileBundle["p"][]>`
      SELECT user_id, display_name, role, avatar_data, bio, xp, streak, is_minor, public_profile, show_certificates
      FROM profiles
      WHERE lower(handle) = ${normHandle}
        AND public_profile = true
        AND is_minor = false`;
    if (!p) return null;

    const [badges, teacher, certs] = await Promise.all([
      db<{ badge_id: string }[]>`SELECT badge_id FROM achievements WHERE user_id = ${p.user_id} ORDER BY earned_at DESC LIMIT 12`,
      p.role === "teacher"
        ? db<PublicProfileBundle["teacher"]>`
            SELECT headline, experience_years, teaching_levels, languages, verified FROM teacher_profiles WHERE user_id = ${p.user_id}`
        : Promise.resolve([]),
      p.show_certificates
        ? db<{ code: string; level_id: string }[]>`SELECT code, level_id FROM certificates WHERE user_id = ${p.user_id} ORDER BY issued_at DESC`
        : Promise.resolve([]),
    ]);
    return { p, badges, teacher, certs };
  });

  if (!bundle) notFound();
  const { p, badges, teacher, certs } = bundle;

  const rank = rankForLang(p.xp, lang);
  const badgeMap = new Map(badgesFor(lang).map((b) => [b.id, b]));
  const tp = CLASSES_OPEN ? (teacher[0] ?? null) : null;

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12">
        <div className="rounded-3xl border border-white/10 bg-[#2A1B37] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-5">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#CFA55B] bg-[#171020]">
              {p.avatar_data ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.avatar_data} alt={p.display_name} className="h-full w-full object-cover" />
              ) : (
                <span className="font-display text-3xl font-bold text-[#CFA55B]">
                  {(p.display_name || "V").slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-3xl font-bold text-[#F6EDDF]">{p.display_name}</h1>
                <span className="rounded-full bg-[#CFA55B]/20 px-2.5 py-0.5 text-xs font-semibold text-[#EED9A4]">
                  {CLASSES_OPEN && p.role === "teacher" ? t("nav.roleTeacher") : t("nav.roleStudent")}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#CFA55B]">{rank.title}</p>
              {tp?.headline && <p className="mt-1 text-sm text-[#F6EDDF]/80">{tp.headline}</p>}
            </div>
          </div>

          {p.bio && <p className="mt-5 text-sm leading-relaxed text-[#F6EDDF]/85">{p.bio}</p>}

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#171020] p-3.5 text-center">
              <div className="font-display text-2xl font-bold text-[#CFA55B] tabular-nums">{p.xp}</div>
              <div className="text-[11px] tracking-wider text-muted uppercase">XP</div>
            </div>
            <div className="rounded-2xl bg-[#171020] p-3.5 text-center">
              <div className="font-display text-2xl font-bold text-[#5FB3A1] tabular-nums">{p.streak}</div>
              <div className="text-[11px] tracking-wider text-muted uppercase">{t("d.streak")}</div>
            </div>
            <div className="rounded-2xl bg-[#171020] p-3.5 text-center">
              <div className="font-display text-2xl font-bold text-[#C55D8A] tabular-nums">{badges.length}</div>
              <div className="text-[11px] tracking-wider text-muted uppercase">{t("lb.colBadges")}</div>
            </div>
          </div>

          {tp && (
            <div className="mt-5 rounded-2xl border border-[#CFA55B]/25 bg-[#171020] p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#EED9A4]">{t("pf.teacherTab")}</span>
                <span className="text-[11px] text-muted">
                  {tp.verified ? t("pf.verified") : t("pf.unverified")}
                </span>
              </div>
              {tp.experience_years !== null && (
                <p className="mt-2 text-xs text-[#F6EDDF]/80">
                  {t("pf.expYears")}: <b className="tabular-nums">{tp.experience_years}</b>
                </p>
              )}
              {tp.teaching_levels?.length > 0 && (
                <p className="mt-1 text-xs text-[#F6EDDF]/80">
                  {t("pf.teachingLevels")}: {tp.teaching_levels.join(", ")}
                </p>
              )}
            </div>
          )}

          {badges.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2.5 text-xs font-semibold tracking-widest text-muted uppercase">{t("lb.colBadges")}</h2>
              <div className="flex flex-wrap gap-2">
                {badges.map((b) => {
                  const info = badgeMap.get(b.badge_id);
                  return (
                    <span key={b.badge_id} className="rounded-full border border-white/10 bg-[#171020] px-3 py-1 text-xs text-[#F6EDDF]">
                      {info ? info.title : b.badge_id}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {certs.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2.5 text-xs font-semibold tracking-widest text-muted uppercase">{t("cert.verified")}</h2>
              <div className="flex flex-wrap gap-2">
                {certs.map((c) => (
                  <Link
                    key={c.code}
                    href={`/verify/${c.code}`}
                    className="rounded-full border border-[#5FB3A1]/40 bg-[#5FB3A1]/15 px-3 py-1 text-xs font-medium text-[#5FB3A1] hover:bg-[#5FB3A1]/25"
                  >
                    {c.level_id.toUpperCase()} · {c.code}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
