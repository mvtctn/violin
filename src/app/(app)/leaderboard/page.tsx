import { LeaderboardView } from "@/components/pages/LeaderboardView";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { leaderboardFor } from "@/lib/leaderboard";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.leaderboard") };
}

export default async function LeaderboardPage() {
  const [user, { lang, t }] = await Promise.all([requireUser(), getT()]);
  return <LeaderboardView {...await leaderboardFor(user.id)} lang={lang} t={t} />;
}
