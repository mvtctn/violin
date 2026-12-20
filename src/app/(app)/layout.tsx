import { requireUser, displayName } from "@/lib/auth";
import { ensureProfile, vnToday } from "@/lib/progress";
import { rankForLang } from "@/content/localize";
import { getLang } from "@/i18n/server";
import { Nav } from "@/components/Nav";
import { BadgeToast } from "@/components/BadgeToast";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, lang] = await Promise.all([requireUser(), getLang()]);
  const p = await ensureProfile(user.id, user.email, user.name);
  const streakAlive = p.last_practice_date && (Date.parse(vnToday()) - Date.parse(p.last_practice_date)) / 86400000 <= 1;
  return (
    <div className="lg:pl-64">
      <Nav name={displayName(user, p.display_name)} xp={p.xp} streak={streakAlive ? p.streak : 0} rank={rankForLang(p.xp, lang).title} />
      <BadgeToast />
      <main className="mx-auto max-w-7xl px-3.5 pt-5 pb-28 sm:px-6 md:px-8 lg:pt-7 lg:pb-12 xl:px-10">{children}</main>
    </div>
  );
}
