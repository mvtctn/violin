import { requireUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { getT } from "@/i18n/server";
import { ProfileForm } from "./form";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("nav.profile") };
}

export default async function ProfilePage() {
  const [user, { t }] = await Promise.all([requireUser(), getT()]);
  const p = await ensureProfile(user.id, user.email, user.name);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-4xl font-bold">{t("pr.title")}</h1>
      <p className="mt-2 mb-6 text-muted">{user.email}</p>
      <ProfileForm name={p.display_name || user.name || ""} goal={p.daily_goal_min} showOnLeaderboard={!!p.show_on_leaderboard} />
    </div>
  );
}
