import "server-only";
import { sql } from "./db";

export type Feature = "ai_feedback" | "posture_coach" | "interactive_sheet" | "unlimited_classes" | "certificates";

/** Cờ mặc định TẮT: mọi tính năng mở miễn phí cho tất cả mọi người. */
export const PREMIUM_ENFORCED = process.env.PREMIUM_ENFORCED === "true";

export async function getUserPlan(userId: string): Promise<"free" | "premium"> {
  const [row] = await sql()<{ plan: "free" | "premium"; expires_at: string | null }[]>`
    SELECT plan, expires_at::text FROM entitlements WHERE user_id = ${userId}`;
  if (!row || row.plan !== "premium") return "free";
  if (row.expires_at && Date.parse(row.expires_at) < Date.now()) return "free";
  return "premium";
}

export async function hasFeature(userId: string, _feature: Feature): Promise<boolean> {
  if (!PREMIUM_ENFORCED) return true;
  const plan = await getUserPlan(userId);
  return plan === "premium";
}
