import "server-only";
import { gaIdFrom } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth";
import { ensureProfile } from "@/lib/progress";
import { Analytics } from "./Analytics";

export const gaId = () => gaIdFrom(process.env.GA_MEASUREMENT_ID);

/** Không đo tài khoản trẻ em, và người mới chưa khai hồ sơ vì chưa biết có phải trẻ em không. */
async function mayMeasure(): Promise<boolean> {
  try {
    const user = await getCurrentUser();
    if (!user) return true;
    const p = await ensureProfile(user.id, user.email, user.name);
    return p.onboarded && !p.is_minor;
  } catch {
    return false;
  }
}

export async function AnalyticsGate() {
  const id = gaId();
  if (!id || !(await mayMeasure())) return null;
  return <Analytics gaId={id} />;
}
