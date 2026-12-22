import "server-only";
import { createHash } from "node:crypto";
import { sql } from "./db";
import { singleflight } from "./cache";

export type FlagConfig = {
  enabled: boolean;
  scope: "all" | "teachers" | "verified";
  rolloutPct: number; // 0..100
};

export const FLAG_KEYS = [
  "ai_feedback",
  "posture_coach",
  "remote_ensemble",
  "virtual_recitals",
  "classes",
  "leaderboard",
  "certificates",
  "signups",
  "teacher_signups",
] as const;
export type FlagKey = (typeof FLAG_KEYS)[number];

export const DEFAULT_FLAGS: Record<FlagKey, FlagConfig> = {
  ai_feedback: { enabled: true, scope: "all", rolloutPct: 100 },
  posture_coach: { enabled: true, scope: "all", rolloutPct: 100 },
  remote_ensemble: { enabled: true, scope: "all", rolloutPct: 100 },
  virtual_recitals: { enabled: true, scope: "all", rolloutPct: 100 },
  classes: { enabled: true, scope: "all", rolloutPct: 100 },
  leaderboard: { enabled: true, scope: "all", rolloutPct: 100 },
  certificates: { enabled: true, scope: "all", rolloutPct: 100 },
  signups: { enabled: true, scope: "all", rolloutPct: 100 },
  teacher_signups: { enabled: true, scope: "all", rolloutPct: 100 },
};

export const DEFAULT_LIMITS = {
  maxClassesVerified: 20,
  maxClassesUnverified: 3,
  maxStudentsUnverified: 15,
  joinRatePerHour: 10,
  maxRecordingBytes: 4_000_000,
  maxMusicXmlFiles: 20,
  aiPerDay: 10,
};

let cache: { at: number; map: Map<string, unknown> } = { at: 0, map: new Map() };
const TTL_MS = 30_000;

export function invalidateSettingsCache() {
  cache.at = 0;
}

async function loadSettings(): Promise<Map<string, unknown>> {
  if (Date.now() - cache.at < TTL_MS && cache.map.size > 0) return cache.map;
  return singleflight("app_settings", async () => {
    if (Date.now() - cache.at < TTL_MS && cache.map.size > 0) return cache.map;
    try {
      const rows = await sql()<{ key: string; value: unknown }[]>`SELECT key, value FROM app_settings`;
      const m = new Map<string, unknown>();
      for (const r of rows) m.set(r.key, r.value);
      cache = { at: Date.now(), map: m };
      return m;
    } catch {
      return cache.map;
    }
  });
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const m = await loadSettings();
  return (m.has(key) ? (m.get(key) as T) : fallback);
}

function hashBucket(userId: string, flagKey: string): number {
  const h = createHash("sha256").update(`${flagKey}:${userId}`).digest();
  return ((h[0] << 8) | h[1]) % 100;
}

export async function isFeatureOn(
  key: FlagKey,
  user?: { id: string; role?: string; verified?: boolean } | null,
): Promise<boolean> {
  const cfg = await getSetting<FlagConfig>(`flag:${key}`, DEFAULT_FLAGS[key]);
  if (!cfg.enabled) return false;
  if (cfg.scope === "teachers" && user?.role !== "teacher") return false;
  if (cfg.scope === "verified" && !user?.verified) return false;
  if (cfg.rolloutPct < 100) {
    if (!user?.id) return false;
    return hashBucket(user.id, key) < Math.max(0, cfg.rolloutPct);
  }
  return true;
}

export async function isMaintenanceMode(): Promise<{ on: boolean; messageVi?: string; messageEn?: string }> {
  const m = await getSetting<{ enabled?: boolean; until?: string | null; messageVi?: string; messageEn?: string }>("maintenance", { enabled: false });
  if (!m.enabled) return { on: false };
  if (m.until && Date.parse(m.until) < Date.now()) return { on: false };
  return { on: true, messageVi: m.messageVi, messageEn: m.messageEn };
}
