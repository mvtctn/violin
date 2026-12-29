import { featureOnFor } from "@/lib/access";
import { guard, json } from "@/lib/api";
import { leaderboardFor } from "@/lib/leaderboard";
import { ensureProfile } from "@/lib/progress";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await guard(req, { write: false });
  if (user instanceof Response) return user;
  if (!(await featureOnFor("leaderboard", await ensureProfile(user.id, user.email, user.name)))) return json({ error: "feature_disabled", feature: "leaderboard" }, 403);
  return json(await leaderboardFor(user.id));
}
